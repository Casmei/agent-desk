# 0037. Gráficos com o Chart do shadcn (Recharts)

- **Status:** Aceita
- **Data:** 2026-12-05
- **Quem decidiu:** dono do projeto

## Contexto

O gráfico "Mensagens por hora/dia" da tela Início (ADR 0036) foi feito com `div` e Tailwind, sem biblioteca de gráficos. Ao usar a tela, o dono do projeto notou que não havia interação: passar o mouse numa coluna não mostrava os valores. A tela serve para mostrar ao comerciante o valor do agente, e ele precisa conseguir ler o número de cada hora ou dia.

## Decisão

- Os gráficos do painel usam o componente **Chart do shadcn** (`pnpm dlx shadcn@latest add chart`), que é um invólucro do **Recharts** e traz dica (`ChartTooltip`) e legenda (`ChartLegend`) no estilo do painel. O componente fica em `components/ui/chart.tsx`, como gerado pela CLI.
- As cores e os rótulos de cada série ficam num `ChartConfig` e são referenciados como `var(--color-<série>)`, como na documentação.
- Barras simples que não são um gráfico (os motivos de handoff e a barra das execuções) continuam em `div`. Elas ganham uma dica com o componente `Tooltip` que já existe.

## Alternativas consideradas

- **Manter o gráfico em `div` e montar uma dica própria:** seria uma camada nossa para algo que a biblioteca resolve, contra a regra de usar a biblioteca do jeito que ela vem.
- **Outra biblioteca de gráficos:** o shadcn já é a base dos componentes do painel, e o Chart dele usa o Recharts.

## Consequências

- O web passa a depender do `recharts`.
- Num gráfico novo, use o `ChartContainer` com um `ChartConfig` em vez de desenhar barras à mão.
- No jsdom o Recharts não mede o tamanho do contêiner. Por isso, os testes da tela verificam a montagem das linhas do gráfico (`chartRows`), e não o desenho do SVG.
