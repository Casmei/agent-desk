# Contexto: Eventos (`events`)

## Propósito do contexto

Permite que o domínio avise o mundo sobre o que aconteceu e que outros reajam sem acoplamento. O sistema emite eventos de domínio, e ouvintes executam ações (webhook externo ou envio de WhatsApp). É a base para o agente conviver com outros agentes e automações (n8n, outros sistemas).

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    DomainEvent["DomainEvent"]
    EventSubscription["EventSubscription"]
    SubscriptionAction["SubscriptionAction"]
    Webhook["webhook"]
    SendChannelMessage["send_channel_message"]
    ChannelConnection["ChannelConnection"]:::external
    ForbiddenTerm["ForbiddenTerm"]:::external
    SendingGuard["SendingGuard"]:::external

    DomainEvent --> EventSubscription
    EventSubscription --> SubscriptionAction
    SubscriptionAction --> Webhook
    SubscriptionAction --> SendChannelMessage
    SendChannelMessage -.->|envia pela| ChannelConnection
    SendChannelMessage -.->|conferido por| ForbiddenTerm
    SendChannelMessage -.->|limitado por| SendingGuard

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

Entidades tracejadas pertencem a outro contexto.

## Entidades e regras

- **`DomainEvent`**: fato ocorrido no domínio. Mínimo do MVP: `MessageReceived`, `ConversationHandedOff`, `ConversationTakenOver`, `SpendingLimitReached`, `SendingLimitReached`, `MessageBlocked`, `AgentRunFailed`.
- **`EventSubscription`**: regra "quando ocorrer o evento X, execute a ação Y".
- **`SubscriptionAction`**: `webhook` (POST do evento para uma URL externa) ou ação interna `send_channel_message` (envia uma mensagem pela conexão para um endereço configurável, com um modelo de texto que pode usar dados do evento).

Regras:

- `SpendingLimitReached` é **um evento só** para os dois limites de gasto, com o campo `scope` (`conversation` ou `agent_daily`).
- **As duas ações têm a mesma forma.** O aviso por WhatsApp é só um ouvinte interno já cadastrado. Um mesmo evento pode ter vários ouvintes (o aviso mais quantos webhooks quiser).
- Todo ouvinte pode ser **ligado ou desligado**.
- Ouvintes do sistema (como o aviso de handoff) vêm cadastrados, podem ser editados e desligados, mas **não apagados**.
- O aviso de handoff é enviado ao número de notificação, com o resumo. Número e texto podem ser editados.
- Ouvintes são executados de forma **assíncrona (fila)**, com novas tentativas em caso de erro. Uma falha do ouvinte não afeta quem emitiu o evento, nem os outros ouvintes do mesmo evento: cada ouvinte tem a sua entrega, com até 5 tentativas em cerca de 2,5 min.
- O ouvinte `webhook` recebe um POST com o evento: `{ id, type, occurredAt, data }`. O `id` se repete nas novas tentativas, para o sistema de fora ignorar a entrega repetida. O ouvinte pode ter uma credencial de cabeçalho HTTP (`http_header`), enviada em cada POST.
- Dados (`data`) de cada evento emitido até agora:
  - `ConversationHandedOff`: `conversationId`, `channelConnectionId`, `contactId`, `reason` (o motivo da posse) e `summary` (o resumo do agente, ou nulo). Emitido quando o agente ou o sistema passa a conversa para humano; nunca com `human_takeover`.
  - `ConversationTakenOver`: `conversationId`, `channelConnectionId` e `contactId`. Emitido no `HumanTakeover`, pelo número do negócio ou pelo painel.
  - `SendingLimitReached`: `channelConnectionId`, `conversationId` e `dailyLimit`.
  - `AgentRunFailed`: `agentRunId`, `conversationId` e `reason` (o erro, por exemplo `LlmProviderUnavailableError`).
  - `SpendingLimitReached`: `scope` (`conversation` ou `agent_daily`), `agentRunId`, `conversationId`, `agentId`, `limitMicroUsd` e `spentMicroUsd`.
  - `MessageBlocked`: `agentRunId`, `conversationId` e `terms` (os termos da lista negra que a reescrita ainda tinha).
- **Ação `send_channel_message`:** envia o texto do modelo para o número cadastrado (só dígitos, com DDI e DDD), pela conexão da conversa do evento.
  - O modelo de texto usa variáveis entre chaves duplas: `{{data.<campo>}}` (os dados do evento, por exemplo `{{data.summary}}`), `{{contact.name}}`, `{{contact.phone}}`, `{{type}}` e `{{occurredAt}}`. Uma variável que não existe, ou vazia, vira texto vazio.
  - A mensagem vai numa conversa com esse número, que nasce com dono humano: assim o agente nunca responde a quem recebe os avisos, o eco é reconhecido e o envio conta no limite diário.
  - Antes de enviar, confere a lista negra e depois as travas de envio da conexão (pausa e limite diário). Barrado, nada sai, o bloqueio vai para o log (`channel message blocked`, com o motivo) e não há nova tentativa.
  - Sem número cadastrado, nada sai e o log registra o motivo.
- **Aviso de handoff (ouvinte do sistema):** todo negócio nasce com ele: `ConversationHandedOff` → `send_channel_message`, por isso não avisa quando o humano assume (`ConversationTakenOver`), ligado, sem número e com um texto padrão que traz o nome e o telefone do cliente e o resumo. Basta cadastrar o número (`PATCH /event-subscriptions/:id` com `address`) para os avisos começarem. Pode ter número e texto editados e ser desligado; apagar responde `409`.
- O tipo de evento e a ação de um ouvinte não mudam depois do cadastro; um campo de outra ação na edição responde `400`; a URL, a credencial e o ligado/desligado mudam.
- O envio da ação `send_channel_message` passa pela lista negra e pelas travas de envio.

## Eventos que emite / consome

- **Emite:** nenhum evento próprio. O contexto entrega os eventos dos outros contextos.
- **Consome:** todos os eventos do mínimo do MVP, emitidos por [conversas](conversations.md), [agente](agent.md), [ferramentas](tools.md), [travas de envio](sending-guards.md), [lista negra](content-guard.md) e [gasto](usage.md).

## Configuráveis

| Item | Padrão |
|---|---|
| Ouvintes (evento, ação, ligado ou desligado) | o ouvinte do sistema do aviso de handoff vem cadastrado |
| Número de notificação e texto do aviso | sem padrão definido no spec |
| Endereço e modelo de texto da ação `send_channel_message` | sem padrão |
| URL da ação `webhook` | sem padrão |

## Requisitos

- REQ-EV-01 Publicar eventos e entregar por fila
- REQ-EV-02 Ouvinte do tipo webhook
- REQ-EV-03 Ação `send_channel_message`
- REQ-EV-04 Ligar e desligar ouvintes
- REQ-EV-05 Ouvinte do sistema para o aviso de handoff
- REQ-EV-06 Falha da execução

## Fora do MVP

- Vários agentes ouvindo e emitindo eventos entre si (a base está pronta, o uso fica no roadmap).
- Outras ações de ouvinte além de `webhook` e `send_channel_message`.
