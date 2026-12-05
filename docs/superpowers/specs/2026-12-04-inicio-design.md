# Tela Início (indicadores do atendimento) — design

- **Data:** 2026-12-04
- **Design de referência:** `apps/web/agent-desk.pen`, nó `S0llX` ("Início — Painel (stats)").
- **Entrega:** um PR, com API e web (não há limite de arquivos por PR; veja o PR #116).

## Intenção

A tela Início **não é um painel de operação diária**. É um **instrumento de conversão**: no fim do teste de um mês, o dono do produto abre a tela com o comerciante e mostra, com números do próprio negócio dele, o valor que o agente entregou. O comerciante "não pode ter argumento". Por isso, o período **30 dias** é tão importante quanto **Hoje**, e todo número tem que ser real ou visivelmente marcado como exemplo.

## Objetivos

- Implementar a tela `S0llX` fielmente, como rota `/` do web (hoje `/` redireciona para `/conversations`).
- Cada número vem da API, calculado a partir dos dados reais do negócio, no período escolhido (Hoje, 7 dias, 30 dias).
- O que o backend não registra aparece **sinalizado** na tela e no layout `.pen`, com `TODO` no código. Depois do PR #117 (M7), gasto e tokens são registrados; sobram o motivo da falha de uma execução e o gasto anterior ao M7.

## Não objetivos

- As abas do cabeçalho que ainda não existem (Contatos, Agente, Ferramentas, Eventos, Uso, Configurações) **ficam de fora**. O cabeçalho ganha só a aba **Início**, ao lado de **Conversas**.
- Gravar o motivo da falha de uma execução do agente.
- Exportar ou compartilhar o relatório.

## Anti-objetivos

- Número inventado que pareça real. Todo dado de exemplo leva o selo na tela.
- Um módulo "dashboard" que lê as tabelas de outros módulos (fere `tech-docs/code/layers.md`).

## Decisões do dono

1. **Um endpoint por módulo** (cada módulo calcula só os próprios indicadores; a tela chama os endpoints em paralelo). Vira ADR.
2. Abas inexistentes ficam de fora do cabeçalho.
3. Os dados que não existem ficam **sinalizados na tela e no `.pen`**, com `TODO` no código. Originalmente valia para gasto e tokens (mock no front); com o M7 (PR #117) esses dados passaram a existir e vêm da API (revisão do Claude, depois do merge do #117).
4. Um PR só, com API e web.

5. **Resolvida pelo agente** = o agente mandou ao menos uma mensagem no período e não houve humano. Envio pausado ou execução descartada sem resposta não contam.
6. **"Humano assumiu" fica separado:** não entra em "Foram para humano" nem baixa a taxa do agente. No card "Por que foram para humano", aparece como uma linha à parte, abaixo de um divisor, com o rótulo "Você assumiu".

## Contrato da API

Todos os endpoints filtram pelo `businessId` do usuário logado, como o resto da API.

### Janela do período (decisão do Claude)

O web calcula a janela e envia `from`, `to` (ISO 8601) e `timeZone`. O fuso é o **fuso salvo na configuração das travas de envio** da conexão, e não o do navegador. Assim, a tela inteira, inclusive os "envios de hoje", fala do mesmo dia do negócio, mesmo que a demonstração seja feita de outro fuso. A tela lê as travas antes de pedir os indicadores. **(decisão do Claude)**

| Período | `from` | `to` | Agrupamento do gráfico |
|---|---|---|---|
| Hoje | 00:00 de hoje no fuso | agora | por hora |
| 7 dias | 00:00 de 6 dias atrás | agora | por dia |
| 30 dias | 00:00 de 29 dias atrás | agora | por dia |

A janela anterior, usada para comparação, é **a mesma janela recuada 1, 7 ou 30 dias de calendário no fuso**. Às 10:00 de Hoje, por exemplo, a comparação é com ontem das 00:00 às 10:00, e não com as últimas 10 horas antes da meia-noite. O web calcula essa janela e a envia como `previousFrom` e `previousTo`, para a API não precisar conhecer o conceito de período. **(decisão do Claude)** O agrupamento é escolhido pelo parâmetro `interval=hour|day` e usa `timeZone` no `date_trunc` do Postgres. A API valida `timeZone` com `@IsTimeZone()`, como já faz o DTO das travas de envio.

### `GET /conversations/insights?from&to&previousFrom&previousTo&timeZone&interval` — módulo `conversations`

```jsonc
{
  "conversations": { "current": 148, "previous": 132 },
  // conversas com ao menos uma mensagem do contato na janela
  "resolvedByAgent": 129,
  // dessas, as que tiveram ao menos uma mensagem author='agent' na janela,
  // nenhuma posse de humano começando na janela e cuja posse atual não é de humano
  "handedOff": 19,
  // conversas com ao menos um handoff do agente começando na janela
  // (HandoffReason exceto human_takeover)
  "humanTakeovers": 5,
  // conversas em que o comerciante assumiu (human_takeover) na janela; não é falha do agente.
  // Coerente com a ADR 0035 (human takeover event): HumanTakeover emite ConversationTakenOver,
  // não ConversationHandedOff, então "handoff" na tela = só agente ou sistema.
  "handoffsByReason": [{ "reason": "customer_asked_for_human", "count": 8 }],
  // uma linha por motivo de HandoffReason (inclui human_takeover) com count > 0, em ordem decrescente
  "messagesByInterval": [
    { "startsAt": "2026-12-04T11:00:00Z", "contact": 12, "agent": 10, "human": 1 }
  ],
  // um item por hora/dia da janela, inclusive os vazios (zeros), via generate_series
  "awaitingHuman": {
    "count": 6,
    "oldest": [
      { "conversationId": "…", "contact": { /* ContactResponseDto */ }, "reason": "customer_asked_for_human", "since": "…" }
    ]
  }
}
```

- `awaitingHuman` **não depende do período**: são as conversas cuja posse atual é de humano (`ended_at is null`, `owner_type = 'human'`) **e** cuja última mensagem é do contato, ou seja, estão esperando resposta. `since` é o início da posse atual. `oldest` traz as 5 mais antigas pelo `since`. **(decisão do Claude)** A tela mostra "N aguardando agora" no KPI "Foram para humano" e a lista no card "Precisam de você".
- Taxa do KPI "Respondidas pelo agente" = `resolvedByAgent / (conversations.current - conversations.takenOver)`, arredondada; `takenOver` são as conversas da janela em que o humano assumiu na janela (decisão 6: não baixam a taxa do agente). Corrigido na revisão final. O subtítulo diz "{resolvedByAgent} de {current} sem humano". Conversas em que o comerciante assumiu não contam como resolvidas pelo agente, mas também não contam como handoff. Com 0 conversas, mostra "—".
- O delta do KPI "Conversas" é `(current - previous) / previous`. Com `previous = 0`, mostra "sem base de comparação". O rótulo segue o período: "vs. ontem", "vs. 7 dias anteriores", "vs. 30 dias anteriores".

### `GET /agent-runs/insights?from&to` — módulo `agent`

```jsonc
{
  "total": 212,
  // execuções iniciadas na janela, exceto as com status running
  "completed": 171,
  "discarded": 36,
  "failed": 5,
  "discardsByReason": [{ "reason": "superseded_by_new_message", "count": 20 }]
}
```

- A tela mostra o detalhe dos descartes como os dois motivos mais frequentes, por extenso (ex.: "nova mensagem, humano assumiu").
- O detalhe de "Falharam" (no design, "erro do provedor de modelo") **não existe no banco**: a tela mostra só a contagem e um selo "motivo não registrado" com `TODO`.

### `GET /usages/insights?from&to` — módulo `usage`

```jsonc
{
  "costMicroUsd": 3420000,
  // soma de usages.cost_micro_usd com created_at na janela
  "promptTokens": 1500000,
  "completionTokens": 300000,
  "conversationsWithUsage": 148,
  // conversas distintas com usage na janela; custo médio por conversa = cost / esse número
  "recordedSince": "2026-12-04T13:00:00Z"
  // created_at do primeiro usage do negócio (null se nunca houve)
}
```

- Se `recordedSince` for posterior a `from` (o gasto só passou a ser registrado no M7), os números de gasto da tela ganham o aviso **"gasto registrado desde {data}"**, para o total de 30 dias não parecer completo sem ser. Com `recordedSince = null`, mostram "—" e "ainda sem gasto registrado".
- **KPI "Gasto do agente":** valor = `costMicroUsd` em US$ (2 casas). Subtítulo em **Hoje**: "de US$ X por dia", com X = soma de `spendingLimitPerDayMicroUsd` dos agentes que têm limite, vinda de `GET /agents`, que já existe. Sem nenhum limite: "sem limite diário". Em 7 e 30 dias: "em 7 dias" ou "em 30 dias". **(decisão do Claude)**
- **Card "Travas de envio":** "Tokens do modelo" = `promptTokens + completionTokens`, abreviado ("1,8 mi"). "Custo médio por conversa" = `costMicroUsd / conversationsWithUsage`.

### `GET /channel-connections/{id}/sending-guards` (existente) — módulo `sending-guards`

Ganha o campo `sentToday: number`, contado com `CountAgentMessagesSince` desde o início do dia no fuso da configuração (lógica que `CheckSendingGuards` já usa). O card "Travas de envio" mostra `sentToday` de `dailyLimit`, a barra de progresso e "Pausa dos envios: Ligada/Desligada". Esse card **não muda com o período**: ele mostra sempre "hoje", e o título deixa isso claro. A conexão é a mesma que o `ConnectionStatus` do cabeçalho já usa.

## Tela (web)

Rota `/` (`apps/web/src/routes/_app/index.tsx`) deixa de redirecionar e renderiza a tela. O cabeçalho (`app-header.tsx`) ganha a aba **Início** (ícone `layout-dashboard`) antes de **Conversas**. O avatar e o logout continuam como estão hoje.

| Bloco do design | Fonte |
|---|---|
| Saudação "Bom dia, {primeiro nome}" | `auth/profile` (`name`). "Bom dia", "Boa tarde" ou "Boa noite" pela hora local. |
| Seletor Hoje / 7 dias / 30 dias | Estado na URL (`?period=today\|7d\|30d`, padrão `today`), para o link já abrir em 30 dias na reunião. |
| KPI Conversas | `conversations.insights` |
| KPI Respondidas pelo agente | `conversations.insights` |
| KPI Foram para humano | `conversations.insights` |
| KPI Gasto do agente | `usages.insights` + limite diário dos agentes (`GET /agents`) |
| Mensagens por hora/dia (barras agrupadas: Contato, Agente, Humano) | `messagesByInterval`, com o Chart do shadcn (Recharts) e dica com os valores (ADR 0037; antes, barras em `div`) |
| Precisam de você | `awaitingHuman`. Clicar num item abre `/conversations/{id}`. "Abrir conversas com humano" leva à lista filtrada por dono humano, se o filtro `owner` já existir na rota. |
| Por que foram para humano | `handoffsByReason`, com rótulos pt-BR dos motivos (glossário) |
| Execuções do agente | `agent-runs.insights` |
| Travas de envio: envios e pausa | `sending-guards` |
| Travas de envio: tokens do modelo e custo médio por conversa | `usages.insights` |

- Rótulos de títulos mudam com o período: "Conversas hoje", "Conversas em 7 dias", "Conversas em 30 dias"; "Mensagens por hora" (Hoje) ou "Mensagens por dia".
- **Sinalização de dado faltante:** um badge discreto ao lado do rótulo, com tooltip explicando. São dois casos:
  - o detalhe de "Falharam" ("motivo não registrado"), com `TODO` no código;
  - os números de gasto quando `recordedSince > from` ("gasto registrado desde {data}").
- **Rótulos dos motivos** (handoff e descarte) incluem os novos do M7: `spending_limit_reached` ("Limite de gasto atingido") e `message_blocked` ("Resposta bloqueada pela lista negra").
- **Estados:** cada card carrega e falha sozinho (skeleton e mensagem curta), porque são quatro requisições independentes. Com zero dados (negócio novo), os cards mostram zeros e um texto vazio claro, nunca um gráfico quebrado.
- **Ordem de carga:** travas de envio primeiro (fornecem o fuso); depois conversas, execuções e gasto em paralelo.
- **Responsivo:** no desktop, segue o design (1600 px). Abaixo de `lg`, os cards empilham em uma coluna, e a linha de KPIs vira grade 2×2.
- **Cliente gerado:** regenerar o `openapi.json` e o Orval (veja a memória sobre `prettier --ignore-path`).

## Layout (.pen)

No nó `S0llX`, o detalhe de "Falharam" ganha a marcação "motivo não registrado", e os números de gasto ganham o exemplo do aviso "gasto registrado desde {data}". Assim, o design e o código dizem a mesma coisa.

## Testes (TDD)

- **Integração (Postgres real)** para cada consulta nova nos repositórios: janela e janela anterior, agrupamento por hora/dia com fuso (incluindo horas vazias), contagem de handoffs por motivo, regra de `awaitingHuman` (posse humana atual + última mensagem do contato), contagem de execuções por status, soma de gasto, tokens e conversas com gasto e `recordedSince`, e isolamento por `businessId`.
- **Unitários** dos casos de uso com stub inline da porta, só onde há regra além de repassar.
- **e2e/controller:** validação dos parâmetros (`from` depois de `to`, `timeZone` inválido e `interval` inválido dão 400).
- **Web (Vitest + Testing Library):** cálculo da janela por período e fuso, rótulos por período, delta e taxa (incluindo divisão por zero), sinalização de dado faltante (falha sem motivo, gasto parcial) e troca de período pela URL.

## Documentos no mesmo PR

- **Glossário:** "Indicadores das conversas" (`ConversationInsights`), "Indicadores das execuções do agente" (`AgentRunInsights`), "Indicadores de gasto" (`UsageInsights`), "Aguardando humano" (`awaitingHuman`), "Envios de hoje" (`sentToday`).
- **ADR nova:** indicadores por módulo, com um endpoint por módulo e a tela compondo; registrar a alternativa do módulo agregador e por que ela foi descartada.
- `documents/mvp/milestones.md` / `roadmap.md`: registrar a entrega.

## Deixado para quem constrói

- Nomes internos das consultas e das portas, seguindo o padrão do módulo.
- Índices novos, se o `EXPLAIN` pedir (ex.: `messages(business_id, sent_at)`), com migration gerada pelo drizzle-kit.
- Pequenos ajustes visuais para ficar fiel ao design com os componentes shadcn existentes.
