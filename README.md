# Juntinhos

App para um casal guardar dinheiro juntinho: um saldo conjunto, dividido em metas (casa, carro, habilitação, móveis, casamento), lançamentos do dia a dia e planejamento mensal a partir da renda de cada um. Funciona no navegador do celular e pode ser instalado na tela inicial (PWA).

## Rodar

```bash
npm install
npm run dev          # sem .env abre em modo demonstração (dados de exemplo em memória)
npm test             # testes (Vitest)
npm run build        # checa tipos e gera dist/
```

## Ligar ao Firebase

1. Crie um projeto no [console do Firebase](https://console.firebase.google.com) (plano Spark, gratuito) e um banco **Firestore** na região `southamerica-east1`.
2. Em **Authentication → Sign-in method**, ative **E-mail/senha** e **Google**. Em **Settings → Authorized domains**, adicione o domínio do site publicado (ex.: `juntinhos.vercel.app`).
3. Em **Configurações do projeto → Seus apps**, registre um app Web e copie `apiKey`, `authDomain`, `projectId` e `appId` para o `.env` (veja `.env.example`) e para as variáveis de ambiente da Vercel.
4. Publique as regras de segurança: `npx firebase login`, depois `npx firebase deploy --only firestore:rules --project <id-do-projeto>`.

As regras (`firestore.rules`) deixam cada casal ver só os próprios dados e limitam o espaço a 2 pessoas. Para testá-las junto com a `FirebaseRepo` nos emuladores (precisa de Java 25 ou mais novo):

```bash
npm run test:firebase
```

### Alternativa: Supabase

Com as variáveis do Firebase vazias e as do Supabase preenchidas, o app usa o Supabase: rode `supabase/migrations/*.sql` em ordem no SQL Editor, preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e, em Authentication → URL Configuration, coloque a URL do site.

Publicação: importe o repositório na Vercel e defina as mesmas variáveis de ambiente. `vercel.json` já manda todas as rotas para o app.

## Estrutura

```
src/
  domain/     regras puras: dinheiro em centavos, saldos, metas, plano do mês (testadas)
  data/       Repository (interface) + FirebaseRepo + SupabaseRepo + MemoryRepo, hooks do TanStack Query, realtime
  ui/         kit visual: ícones SVG, anel e números animados com GSAP, sheet, campos, gráfico
  features/   telas por assunto: auth, couple, home, goals, month, history, settings, transactions
  app/        rotas, guards, barra de navegação
firestore.rules  regras de segurança do Firestore (casal só vê o que é seu, no máximo 2 pessoas)
supabase/     schema, RLS e funções do backend alternativo
docs/         design e plano de implementação
```

Decisões principais:
- **Centavos inteiros** em todo lugar; texto em pt-BR só na borda (`parseBRL`/`formatBRL`).
- **Saldo derivado** das movimentações (`computeBalances`), nunca guardado: não há como os números dos dois celulares divergirem.
- **Repository** isola o Supabase: a UI é testada com `MemoryRepo` e o modo demo usa o mesmo código.
- **Segurança no banco**: as regras do Firestore (ou a RLS, no Supabase) limitam cada dado ao casal de quem está logado; entrar num casal só pelo código, no máximo 2 pessoas.
- **Tempo real**: mudanças feitas por um aparecem no celular do outro (Supabase Realtime invalida o cache).
- **Movimento** com GSAP, desligado quando o sistema pede movimento reduzido.
