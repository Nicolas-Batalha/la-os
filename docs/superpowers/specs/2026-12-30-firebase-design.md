# Banco do Juntinhos no Firebase

## Por quê
O casal quer o banco de dados e o login do Juntinhos no Firebase em vez do Supabase.
Ainda não há dados reais, então não há migração de dados: é só trocar o backend.
O app tem que continuar igual para os dois: mesmas telas, mesma sincronização entre os celulares, mesmas regras (só o casal vê os próprios dados, no máximo 2 pessoas por espaço).

## Objetivos
- Uma `FirebaseRepo` que implementa a interface `Repository` (`src/data/repository.ts`) com Firestore e Firebase Auth. As telas não mudam.
- Login por e-mail/senha e por Google.
- Criar espaço do casal e entrar pelo código de convite, com no máximo 2 membros, garantido pelas regras de segurança.
- Sincronização em tempo real entre os dois aparelhos (`subscribe`).
- Tudo no **plano grátis (Spark)**: sem Cloud Functions.
- Regras de segurança do Firestore versionadas no repositório e testadas no emulador.

## Não-objetivos
- Migrar dados do Supabase (não existem).
- Hospedar o site no Firebase Hosting: a hospedagem e a função `/api/preview` continuam na Vercel.
- Apagar o código do Supabase: `SupabaseRepo` e `supabase/` ficam, para poder voltar.

## Anti-objetivos
- Um membro conseguir ler ou mudar dados de outro casal, ou um terceiro conseguir entrar num espaço cheio. Isso seria falha mesmo que o app "funcione".

## Abordagens consideradas
1. **Firestore + regras de segurança, plano grátis (escolhida).** Criar e entrar no casal viram gravações em lote (batch) que as regras validam com `get`/`getAfter`/`exists`. Sem custo e sem cartão.
2. **Firestore + Cloud Functions para criar e entrar no casal.** Lógica no servidor, mais simples de raciocinar, mas exige o plano Blaze (cartão de crédito).
3. **Manter o Supabase.** Já funciona; o casal preferiu o Firebase.

## Modelo de dados (Firestore)
IDs são os automáticos do Firestore (strings); o domínio já trata IDs como string. Dinheiro continua em centavos inteiros.

```
members/{uid}                 { coupleId, name, color, createdAt, inviteCode? }
invites/{code}                { coupleId }
couples/{coupleId}            { name, inviteCode, memberIds: [uid], createdAt }
couples/{coupleId}/goals/{id}         { name, icon, target, deadline, sortOrder }
couples/{coupleId}/categories/{id}    { name, icon, color, sortOrder }
couples/{coupleId}/transactions/{id}  { type, amount, categoryId, goalId, memberId, date, note, isContribution, createdAt }
couples/{coupleId}/monthPlans/{YYYY-MM} { month, savingsTarget, spendingLimit, incomes, categoryLimits }
couples/{coupleId}/weddingItems/{id}  { name, price, bought, sortOrder }
couples/{coupleId}/needLists/{id}     { name, icon, categoryId, sortOrder }
couples/{coupleId}/needItems/{id}     { listId, name, price, requestedBy, url, imageUrl, boughtAt, createdAt }
```

- `members` fica no topo para achar o casal de quem está logado (`getMe`) sem saber o `coupleId`.
- O plano do mês usa o próprio mês como ID do documento, então é único por casal sem índice.
- `createdAt` e `boughtAt` são gravados como Timestamp do Firestore e convertidos para string ISO na leitura, como hoje.
- `coupleId` não é gravado dentro das subcoleções: vem do caminho.

## Criar e entrar no casal
- **Criar:** um único batch grava `couples/{novo}` (com `memberIds: [uid]`), `members/{uid}`, `invites/{código}` e os itens iniciais. São as mesmas metas, categorias e listas iniciais que hoje estão em `create_couple` (`supabase/migrations/0004_needs.sql`). O código tem 6 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. A unicidade vem de `invites/{código}` só poder ser criado se não existir; havendo colisão, gera outro e tenta de novo.
- **Entrar:** o cliente lê `invites/{código}`; se não existir, o erro é `invalid_code`. Depois um batch cria `members/{uid}` (com `coupleId` e `inviteCode`) e faz `arrayUnion(uid)` em `couples/{id}.memberIds`.
  - As regras exigem que o `inviteCode` do membro aponte para esse casal.
  - O casal só pode mudar em `memberIds`, ganhando exatamente o próprio `uid`, e o total fica ≤ 2.
  - O documento `members/{uid}` não pode existir antes.
- Erros: se `members/{uid}` já existe, `already_member`. Se o batch de entrar for negado e o membro não existia, `couple_full`. As mensagens em `src/data/errors.ts` continuam as mesmas.
- Membro novo ganha a cor `#C6F432` (quem cria) ou `#FFB38A` (quem entra), como hoje.

## Regras de segurança (`firestore.rules`)
- Função auxiliar: `myCouple()` = `get(members/{auth.uid}).data.coupleId` para leituras. Para escritas, usar `getAfter(...)`: no batch de criar o casal, o membro e os itens iniciais são gravados juntos, e `get` ainda não veria o membro.
- `members/{uid}`:
  - ler: quem é do mesmo casal;
  - criar: só o próprio `uid`, nos dois fluxos acima;
  - atualizar: só o próprio, e só `name` e `color`;
  - apagar: ninguém.
- `invites/{code}`: `get` por qualquer usuário logado; `list` proibido; criar só junto com o casal; nunca alterar.
- `couples/{id}`: ler e mudar `name` só membros; o caminho de entrar descrito acima; apagar ninguém.
- Subcoleções: ler e escrever só se `coupleId == myCouple()`. Validação equivalente às `check` do Postgres:
  - tipos e tamanhos de texto (meta 1–40, categoria 1–30, lista 1–40, item 1–60, nota ≤ 140);
  - ícones permitidos, `amount > 0`, valores ≥ 0;
  - `month` no formato `YYYY-MM`;
  - `url`/`imageUrl` começando com http(s) e ≤ 2000 caracteres;
  - cor `#RRGGBB`.
- Integridade entre documentos, como nas políticas de hoje:
  - `memberId` e `requestedBy` precisam ser membros do casal;
  - `goalId`, `categoryId` e `listId`, quando presentes, precisam existir no mesmo casal (`exists`).

## Apagar com efeito em cascata
O Firestore não faz cascata: a `FirebaseRepo` faz isso num batch, como a `MemoryRepo` já faz.
- Apagar meta: os lançamentos com aquele `goalId` passam a `null`, e o dinheiro volta ao saldo livre.
- Apagar categoria: `categoryId` passa a `null` nos lançamentos e nas listas.
- Apagar lista: apaga os itens dela.

## Login
- E-mail/senha com `createUserWithEmailAndPassword` / `signInWithEmailAndPassword`.
  - Quem cria conta já fica logado, então `needsConfirmation: false`.
  - Erros do Firebase mapeados para `invalid_credentials`, `email_taken` e `weak_password`.
- Google com `signInWithPopup`. O redirect do Firebase falha em navegadores que bloqueiam armazenamento de terceiros quando o site não está no domínio do Firebase, e o site fica na Vercel. O comentário de `signInWithGoogle` na interface é ajustado.
- `onAuthChange` com `onAuthStateChanged`. `getSessionUserId` espera o Auth inicializar (`authStateReady()`).

## Tempo real
`subscribe` abre um `onSnapshot` por subcoleção do casal, mais um na consulta `members where coupleId == …`. Cada um chama `onChange(tabela)` com os nomes de `Table` de hoje (`transactions`, `goals`, …), ignorando o primeiro snapshot. Antes de saber o casal não há nada a ouvir. O retorno cancela todos.

## Escolha do backend
`createRepo` (`src/data/createRepo.ts`) segue esta ordem:
- com `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` e `VITE_FIREBASE_APP_ID` → `FirebaseRepo`;
- senão, com as variáveis do Supabase → `SupabaseRepo`;
- senão, ou com `VITE_DEMO=1` → modo demo.

`isDemo()` segue a mesma regra. `.env.example` e README são atualizados. `vite.config.ts` ganha um chunk `firebase`.

## Testes
- Testes da `FirebaseRepo` e das regras contra os emuladores de Auth e Firestore (`firebase-tools` e `@firebase/rules-unit-testing` como devDependencies). O script é `npm run test:firebase`, com `firebase emulators:exec`.
- Casos obrigatórios:
  - criar casal;
  - entrar pelo código;
  - terceiro barrado (`couple_full`);
  - código inválido;
  - `already_member`;
  - membro de um casal não lê nem grava no outro;
  - cascatas de apagar;
  - `subscribe` avisa quando o outro aparelho grava.
- `npm test` continua rodando sem Java nem emulador.

## O que o casal faz (fora do código)
1. Criar um projeto no console do Firebase (plano Spark) e um banco Firestore (região `southamerica-east1`).
2. Em Authentication, ativar "E-mail/senha" e "Google" e adicionar o domínio da Vercel aos domínios autorizados.
3. Registrar um app Web e passar a configuração (apiKey, authDomain, projectId, appId) para o `.env.local` e para a Vercel.
4. Publicar as regras: `firebase deploy --only firestore:rules`. Pode ser feito por esta sessão se o Firebase CLI estiver logado; senão, o casal roda no próprio computador.

## Fica com quem constrói
- Divisão em arquivos (por exemplo, mapeadores do Firestore separados da classe).
- Se o carregamento do SDK escolhido é dinâmico, para não baixar Firebase e Supabase juntos.
- Formato exato das mensagens de erro internas, desde que os códigos de `RepoErrorCode` sejam respeitados.
