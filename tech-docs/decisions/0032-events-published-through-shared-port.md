# 0032. Eventos publicados por uma porta em `shared` e entregues por fila, um job por ouvinte

- **Status:** Aceita
- **Data:** 2026-11-30
- **Quem decidiu:** dono do projeto

## Contexto

O M6 introduz os eventos de domínio (REQ-EV-01). Quem emite é o módulo dono do fato: `conversations` (`ConversationHandedOff`), depois `agent` (`AgentRunFailed`) e `sending-guards` (`SendingLimitReached`). Quem entrega aos ouvintes é o módulo `events`.

No M6.3, a ação `send_channel_message` faz o `events` enviar WhatsApp, ou seja, depender de `channels` e `conversations`. Se os módulos que emitem dependessem da `application` do `events` para publicar, surgiria o ciclo `events → channels → conversations → events`, o mesmo tipo de ciclo que a [ADR 0022](0022-conversation-records-queue-delivers.md) evitou.

Os ouvintes chamam sistemas de fora (webhooks), que podem estar lentos ou fora do ar, e a falha de um ouvinte não pode afetar quem emitiu nem os outros ouvintes.

## Decisão

- Quem emite chama a porta `EventPublisher`, em `shared/events`, dentro do caso de uso, de forma explícita. A implementação enfileira o evento na fila `domain-events` do BullMQ ([ADR 0004](0004-redis-bullmq.md)). Nenhum módulo que emite depende do `events`.
- O evento tem a forma `{ id, type, occurredAt, data }`, mais o negócio para o roteamento interno. O `id` é gerado na publicação e é o mesmo em todas as tentativas, para quem recebe poder ignorar duplicatas. O corpo do webhook é esse envelope, sem o negócio.
- O consumidor da `domain-events` fica na `interface` do `events`. Ele lê os ouvintes ligados daquele tipo de evento, no negócio do evento, e agenda um job `deliver-event` por ouvinte na fila `event-deliveries`.
- Cada job `deliver-event` tem 5 tentativas, com espera exponencial a partir de 10 s (cerca de 2,5 min no total). Conta como falha: timeout, erro de rede ou status HTTP fora de 2xx.
- O webhook pode apontar para uma credencial `http_header` ([ADR 0026](0026-centralized-credentials.md)), enviada como cabeçalho em cada POST.

## Alternativas consideradas

- **Publicar pela `application` do `events`:** segue a regra entre módulos ao pé da letra, mas cria o ciclo no M6.3 e exigiria `forwardRef`.
- **`@nestjs/event-emitter`:** é o padrão oficial do Nest para desacoplar, mas adiciona uma dependência e um salto em memória (o evento se perde se o processo cair antes de enfileirar) e deixa a ligação implícita.
- **Um job por evento, executando todos os ouvintes:** é mais simples, mas a nova tentativa repete os ouvintes que já tinham dado certo (webhook e aviso de WhatsApp duplicados).
- **3 tentativas a partir de 1 s, como a entrega de mensagem:** a margem de cerca de 3 s não cobre a queda curta de um sistema de fora.

## Consequências

- A dependência continua num só sentido: os módulos emitem pelo `shared`, e o `events` pode usar `conversations` e `channels` para executar as ações.
- O `shared` ganha uma porta e uma fila. A regra do `shared` é cumprida, porque três módulos publicam.
- Se o evento não puder ser enfileirado depois de o fato ser gravado (Redis fora do ar), ele se perde. É o mesmo risco aceito na ADR 0022, sem outbox no MVP.
- O ouvinte desligado é conferido no espalhamento: um job já agendado é executado mesmo que o ouvinte seja desligado logo depois.
- A falha definitiva de um webhook aparece no log cerca de 2,5 min depois do evento.
