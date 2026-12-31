# laço — nova identidade e página inicial

**Por quê:** o app passa a se chamar **laço** e ganha identidade própria (imagem do usuário): dois círculos que se encontram — coral e lavanda — e o espaço em comum.

**Objetivos**
- Trocar tudo o que é visível: nome, logo, ícone (alianças no quadrado framboesa), cores, fontes, fundo claro; celular e computador.
- Página inicial pública em `/` para quem não entrou, no estilo da imagem.

**Não-objetivos:** recursos novos (agenda, ciclo, chat, localização, álbum, ebook, IA) e preço/assinatura.
**Anti-objetivo:** a página inicial prometer algo que o app não faz.

**Abordagens**
1. *Trocar os tokens de design e renomear os semânticos (escolhida):* as cores passam por ~10 variáveis; renomear `--c-lime`→`--c-primary` etc. deixa o código honesto.
2. *Só trocar os valores das variáveis antigas (descartada):* rápido, mas "lime" valendo framboesa confunde quem mantém.
3. *Tema claro + escuro (descartada por ora):* dobra a checagem de contraste; a identidade é clara.

**Identidade**
- Paleta: Blush `#FFF7F5` (fundo), Pêssego `#FFD9CF`, Coral `#F0616D`, Framboesa `#C9384A` (ação principal), Lavanda `#8B7BE8`, Ameixa `#2B1B2E` (texto).
- Tipografia: Nunito Black (títulos e números), Inter (texto).
- Logo: dois círculos sobrepostos (coral e lavanda, interseção mais escura) + "laço" em Nunito Black. Ícone: duas alianças brancas sobre quadrado framboesa.
- Cores de pessoa: coral (quem cria) e lavanda (quem entra). Gasto em coral, guardado em lavanda.

**Página inicial** (decisões do usuário: "app e página inicial"; conteúdo só do que existe — minha recomendação aceita)
- Barra: logo, links "Recursos" e "Como funciona", "Entrar" e botão "Criar conta".
- Destaque: "A vida a dois, organizada com carinho." + texto sobre o dinheiro do casal, metas e lista de compras; botões "Criar nosso espaço" e "Ver recursos"; ilustração de celular com a tela do app.
- Recursos em cartões: Dinheiro do casal (saldo, livre × separado), Planejar o mês, Metas, Gastos por categoria, Precisamos, Histórico.
- Como funciona: 3 passos (cria o espaço, convida com código, lançam juntos).
- Rodapé: "© laço · feito para casais". Sem preço.

**Fica para quem constrói:** espaçamentos, textos dos cartões, ilustração exata do celular.
**Não muda:** id do projeto Firebase `juntinhos-casal` (permanente, invisível) e o endereço do site.
