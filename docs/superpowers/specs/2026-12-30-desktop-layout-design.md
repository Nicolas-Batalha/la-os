# Layout para computador — desenho curto

**Por quê:** no computador o Juntinhos aparece como uma coluna de celular no meio da tela. O casal quer planejar o mês e ver gastos no computador com uma tela que pareça feita para ele.

**Objetivo:** a partir de 1024 px de largura, menu lateral fixo e conteúdo aproveitando a largura. **Não-objetivo:** mudar qualquer coisa abaixo de 1024 px (celular e tablet em pé ficam idênticos). **Anti-objetivo:** listas e formulários esticados de ponta a ponta.

**Abordagens consideradas**
1. *Só CSS, uma navegação só (escolhida):* o mesmo `<nav aria-label="Principal">` vira barra embaixo no celular e coluna lateral no computador via media query; os links extras ficam ocultos no celular. Nenhuma lógica nova, nada duplicado na acessibilidade, testes atuais continuam valendo.
2. *Componentes separados para computador (descartada):* duas navegações e páginas próprias; dobra o código e a manutenção sem ganho para o casal.
3. *Detectar largura em JS (descartada):* pisca na troca e depende de JS para layout.

**O desenho (≥ 1024 px)**
- Menu lateral (240 px) com marca "Juntinhos", Início, Metas, Gastos, Mês, Precisamos, Histórico, Ajustes e o botão "+ Nova movimentação" com texto.
- Início em painel (até 1080 px): saldo em cima; mês e "Precisamos" lado a lado; metas em grade (todas visíveis, sem rolagem lateral); últimas movimentações embaixo.
- Demais telas: coluna de até 720 px.
- Janelas (Sheet) abrem centralizadas como modal (sem a alça de arrastar), fecham com Esc ou clique fora, como já fazem.
- Abaixo de 1024 px: exatamente como hoje.

**Fica para quem constrói:** espaçamentos exatos, ícones novos para Histórico/Ajustes, animação do modal.
