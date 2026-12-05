# 0035. O `HumanTakeover` emite `ConversationTakenOver`

- **Status:** Aceita
- **Data:** 2026-12-04
- **Quem decidiu:** dono do projeto

## Contexto

Todo handoff emitia `ConversationHandedOff`, inclusive o `HumanTakeover`, que acontece quando o humano responde pelo número do negócio ou assume a conversa pelo painel. O aviso de handoff escuta `ConversationHandedOff`, então o número de notificação recebia um aviso a cada vez que alguém da equipe respondia um cliente, com o resumo vazio, porque no `HumanTakeover` não há resumo do agente. Em produção, a maior parte dos avisos de um dia foi desse tipo, e os avisos úteis (o agente pedindo ajuda, com o contexto) se perdiam no meio.

São dois fatos diferentes: no handoff, o agente ou o sistema pede que alguém assuma; no `HumanTakeover`, o humano já assumiu.

## Decisão

- `ConversationHandedOff` passa a ser emitido só quando o agente ou o sistema passa a conversa para humano (`customer_asked_for_human`, `agent_cannot_help`, `max_iterations_reached`, `spending_limit_reached`, `daily_limit_reached`, `message_blocked`, `agent_run_failed`), com motivo e resumo.
- O `HumanTakeover` emite um evento novo, `ConversationTakenOver`, com `{ conversationId, channelConnectionId, contactId }`.
- O motivo `human_takeover` continua gravado na posse da conversa; só o evento muda.
- O `HandOffConversation` continua sendo o único lugar que troca o dono da conversa para humano e escolhe o evento pelo motivo.
- O handoff por limite diário de envios passa a levar um resumo fixo, como já acontece na falha da execução, para o aviso não chegar vazio.

## Alternativas consideradas

- **Não emitir evento no `HumanTakeover`:** é a mudança mais simples, mas o takeover deixa de existir para webhooks e para o n8n.
- **Filtrar o motivo no aviso de handoff:** o evento ficaria igual e só o ouvinte do sistema ignoraria `human_takeover`. Seria uma regra escondida em um ouvinte específico, que um ouvinte cadastrado pelo dono não teria como reproduzir.

## Consequências

- O evento passa a dizer o fato. Cada ouvinte escolhe o que escutar sem precisar olhar o motivo.
- Um webhook cadastrado em `ConversationHandedOff` deixa de receber os `HumanTakeover`. Quem quiser recebê-los cadastra um ouvinte em `ConversationTakenOver`.
- Um gatilho novo de handoff feito pelo agente ou pelo sistema deve mandar um resumo, porque é ele que aparece no aviso.
