# Contexto: Travas de envio (`sending-guards`)

## Propósito do contexto

Protege o número do negócio contra banimento do WhatsApp por comportamento de robô. As travas valem para **todo envio automático** (respostas do agente e avisos de ouvintes). Mensagens do humano pelo celular não passam por aqui.

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    SendingGuard["SendingGuard"]
    Pause["Pausar envios automáticos"]
    DailyLimit["Limite por dia"]
    SendingLimitReached["SendingLimitReached"]
    AgentRun["AgentRun"]:::external
    EventSubscription["EventSubscription"]:::external
    Conversation["Conversation"]:::external

    SendingGuard --> Pause
    SendingGuard --> DailyLimit
    AgentRun -.->|envio automático| SendingGuard
    EventSubscription -.->|envio automático| SendingGuard
    DailyLimit -->|ao atingir| SendingLimitReached
    SendingLimitReached -.->|conversa vai para humano| Conversation

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

Entidades tracejadas pertencem a outro contexto.

## Entidades e regras

- **`SendingGuard`**: regra que limita os envios automáticos para proteger o número. No MVP há duas:
  - **Pausar envios automáticos:** interruptor geral. Ligado, o agente não envia nada.
  - **Limite por dia:** máximo de envios automáticos por dia, contado no fuso configurável. Cada parte da resposta do agente (`ReplyPart`) conta como um envio. As travas são conferidas uma vez antes da primeira parte, então uma resposta já começada termina mesmo se passar do limite.

Regras:

- Envio bloqueado por trava: a mensagem não sai e o bloqueio é registrado.
- Se for o limite diário, emite `SendingLimitReached` e a conversa vai para humano.
- Na ordem do envio automático, as travas vêm depois da lista negra e antes da simulação de digitação.
- **Contagem do dia:** são as mensagens do agente da conexão com status `pending` ou `sent`, desde a meia-noite no fuso configurado. Mensagens que falharam não contam. A contagem vem direto da tabela de mensagens, sem contador à parte. Os avisos dos ouvintes (`send_channel_message`) também contam, porque saem como mensagens do agente.
- **Bloqueio registrado:** o envio barrado gera uma linha de log `automatic sending blocked`, com o motivo (`paused` ou `daily_limit_reached`), e a execução do agente termina descartada com `sending_paused` ou `daily_limit_reached`. No limite diário, o contexto emite `SendingLimitReached` (com a conexão, a conversa e o limite) e pede o handoff da conversa, com o motivo `daily_limit_reached`.
- **Envios de hoje** (`sentToday`): o `GET` das travas de envio devolve também quantos envios automáticos a conexão fez desde a meia-noite, no fuso das travas (veja a ADR 0036).

## Eventos que emite / consome

- **Emite:** `SendingLimitReached`, ao bloquear pelo limite diário. O handoff da conversa emite também `ConversationHandedOff`.
- **Consome:** nenhum evento. É consultado a cada envio automático.

## Configuráveis

As travas valem **por conexão** (`SendingGuardSettings`), porque o banimento do WhatsApp é por número. A API de gestão lê e atualiza os valores em `/channel-connections/:channelConnectionId/sending-guards`. Enquanto a conexão não tiver valores gravados, valem os padrões.

| Item | Padrão |
|---|---|
| Pausa de envios automáticos | desligada |
| Limite de envios por dia | 200 |
| Fuso para contar o dia | `America/Sao_Paulo` (nome da base de fusos IANA; um fuso desconhecido é recusado) |

## Requisitos

- REQ-SG-01 Configurar as travas
- REQ-SG-02 Pausa bloqueia o envio automático
- REQ-SG-03 Limite diário de envios

## Fora do MVP

- Intervalo mínimo e máximo entre primeiras mensagens: só faz sentido quando o agente inicia conversas (prospecção, roadmap).
- Prospecção ativa e campanhas.
