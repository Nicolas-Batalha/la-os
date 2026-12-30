# Layout para computador — plano

**Spec:** docs/superpowers/specs/2026-12-30-desktop-layout-design.md
**Arquitetura:** só CSS (`@media (min-width: 1024px)`) mais marcações mínimas no JSX. Uma única navegação.

### Tarefa 1 — Navegação única que vira menu lateral
- Teste (`src/app/App.test.tsx`): a navegação "Principal" tem links Precisamos, Histórico e Ajustes, e o botão "Nova movimentação" continua sendo um só.
- `src/ui/Icon.tsx`: ícones `history` e `settings`.
- `src/app/chrome.tsx`: `BottomNav` ganha marca, os três links extras (classe `s.extra`) e texto no botão (`s.addLabel`).
- `src/app/layout.module.css`: no celular `.brand`, `.extra`, `.addLabel` ocultos; no computador `.nav` vira coluna fixa à esquerda, `.app` ganha margem do menu e largura 720 (1080 quando a página tem `[data-wide]`).

### Tarefa 2 — Início em painel
- `HomePage.tsx`: raiz `div data-wide className={s.home}`, mês + Precisamos agrupados.
- `home.module.css`: grade de duas colunas e metas em grade no computador.

### Tarefa 3 — Janelas centralizadas
- `Sheet.module.css`: no computador o fundo centraliza, painel com cantos arredondados e largura 560, alça oculta.
- `Sheet.tsx`: no computador anima com fade + leve subida em vez de subir a tela toda.

### Verificação
`npm test`, `npm run typecheck`, `npm run lint`, `npm run build`; capturas em 390 px e 1440 px para Início, Metas, Gastos e a janela de nova movimentação.
