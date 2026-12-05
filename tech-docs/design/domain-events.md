# Design: eventos de domínio e entrega aos ouvintes

## Visão geral

Um módulo avisa que algo aconteceu (por exemplo, `ConversationHandedOff`) e os ouvintes (`EventSubscription`) desse evento são executados, sem que quem avisa conheça quem escuta. A publicação é uma porta em `shared/events`; a entrega mora no módulo `events` e roda na fila (BullMQ), do lado assíncrono da [arquitetura](../architecture.md#fronteira-síncrona-e-assíncrona). A decisão estrutural está na [ADR 0032](../decisions/0032-events-published-through-shared-port.md).

## Requisitos de negócio

- `documents/contexts/events.md` e REQ-EV-01: os ouvintes rodam por fila, com novas tentativas, e a falha de um ouvinte não afeta quem emitiu.
- REQ-EV-02: um ouvinte `webhook` faz POST do evento para uma URL; um mesmo evento pode ter vários ouvintes.
- REQ-EV-04: todo ouvinte pode ser ligado e desligado.
- `documents/processes/handoff.md`: o `conversations` emite `ConversationHandedOff` sempre que o agente ou o sistema passa a conversa para humano, e `ConversationTakenOver` no `HumanTakeover` ([ADR 0035](../decisions/0035-human-takeover-event.md)).

## Requisitos técnicos

- Sem ciclo entre módulos: no M6.3, o `events` passa a usar `channels` e `conversations` para enviar WhatsApp.
- A chamada que publica fica explícita no caso de uso.
- A falha de um ouvinte não repete os ouvintes que já deram certo.
- Quem recebe o webhook consegue ignorar a mesma entrega repetida.
- O webhook pode se autenticar sem expor segredo.

## Soluções candidatas

1. **Publicar pela `application` do `events`:** o caso de uso que emite chama `PublishEvent` do `events`.
2. **Porta `EventPublisher` em `shared`, com a fila `domain-events`:** quem emite só enfileira; o `events` consome.
3. **`@nestjs/event-emitter`:** quem emite dispara em memória, e um `@OnEvent` do `events` enfileira.

E, para a entrega: **um job por evento** (executa todos os ouvintes) ou **um job por ouvinte** (o evento é espalhado em jobs independentes).

## Avaliação

| Critério | 1. `application` do `events` | 2. Porta em `shared` | 3. Event emitter |
|---|---|---|---|
| Ciclo no M6.3 | sim (`forwardRef`) | não | não |
| Chamada explícita | sim | sim | não (`@OnEvent`) |
| Perde evento se o processo cair | não | não | sim, entre o emit e a fila |
| Dependência nova | não | não | sim |

| Critério | Um job por evento | Um job por ouvinte |
|---|---|---|
| Falha isolada | não: a nova tentativa repete todos | sim |
| Filas | uma | duas |

## Solução escolhida

Porta em `shared` e um job por ouvinte.

```mermaid
sequenceDiagram
    participant C as conversations (caso de uso)
    participant P as EventPublisher (shared)
    participant Q1 as fila domain-events
    participant S as ScheduleEventDeliveries (events)
    participant Q2 as fila event-deliveries
    participant D as DeliverEvent (events)
    participant W as webhook externo
    C->>P: publish({ businessId, type, data })
    P->>Q1: { id, businessId, type, occurredAt, data }
    Q1->>S: evento
    S->>S: ouvintes ligados do tipo, no negócio
    S->>Q2: um deliver-event por ouvinte
    Q2->>D: { subscriptionId, event }
    D->>W: POST { id, type, occurredAt, data }
    W-->>D: 2xx, ou falha e nova tentativa
```

- **`shared/events`:** `EventPublisher` (porta), `EventPublisherQueue` (implementação) e `EventPublisherModule`, que o módulo que emite importa. O `id` (uuid v7) e o `occurredAt` são gerados na publicação. A fila `domain-events` tem 3 tentativas, a partir de 1 s, só para o espalhamento.
- **Módulo `events`:**
  - `domain`: `EventSubscription`, com `eventType` e `action` fixos depois de criados.
  - `application`: `ScheduleEventDeliveries` (espalha), `DeliverEvent` (executa um ouvinte e lança erro na falha, para a fila tentar de novo) e o cadastro (`CreateEventSubscription`, `ListEventSubscriptions`, `UpdateEventSubscription`, `RemoveEventSubscription`). Portas: `EventSubscriptionPort`, `EventDeliveryPort` e `WebhookCaller`.
  - `infrastructure`: tabela `event_subscriptions` (veja [`data-model.md`](../data-model.md)), `EventDeliveryQueue` (5 tentativas, a partir de 10 s) e `HttpWebhookCaller` (timeout de `EVENT_WEBHOOK_TIMEOUT_MS`).
  - `interface`: `EventSubscriptionsController` (`/event-subscriptions`), `DomainEventsConsumer` e `EventDeliveriesConsumer`, que registra no log cada falha e a falha definitiva.
- **Corpo do POST:** o envelope `{ id, type, occurredAt, data }`, sem o negócio. Com credencial `http_header`, o cabeçalho vai junto.
- **`ConversationHandedOff`:** `data` é `{ conversationId, channelConnectionId, contactId, reason, summary }`. O `reason` é o motivo da posse que começou (`ConversationOwnershipReason`); o `summary` fica nulo até a ferramenta `handoff_to_human` (M6.5). Nunca vem com `human_takeover`.
- **`ConversationTakenOver`:** `data` é `{ conversationId, channelConnectionId, contactId }`, sem motivo nem resumo, porque o motivo é sempre o `HumanTakeover` ([ADR 0035](../decisions/0035-human-takeover-event.md)).

## Consequências

- Um módulo novo que emite só importa o `EventPublisherModule` e chama `publish` no caso de uso.
- Ouvinte removido depois do espalhamento: a entrega não faz nada. Ouvinte desligado depois do espalhamento: a entrega acontece (ADR 0032).
- A ação `send_channel_message` (M6.3) e o aviso de handoff (M6.4) entram como mais um caminho do `DeliverEvent`: o ouvinte guarda o que a ação precisa em `settings` (`jsonb`), e o `SendChannelMessage` usa `conversations` e `sending-guards` pela `application` deles. É o uso que a porta em `shared` destravou, sem ciclo.
- Deixado para depois: uma outbox para não perder o evento com o Redis fora do ar. A lista negra na ação `send_channel_message` entrou no M7.6 ([ADR 0035](../decisions/0035-spending-and-content-guardrails.md)).
