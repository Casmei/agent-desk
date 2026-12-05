# Contexto: Gasto (`usage`)

## Propósito do contexto

Guardrail de gasto. Registra modelo, tokens e custo de cada chamada ao modelo e trava a execução ao passar dos limites, para o agente não entrar em loop nem gastar sem controle.

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    Usage["Usage"]
    SpendingLimit["SpendingLimit"]
    SpendingLimitReached["SpendingLimitReached (scope)"]
    AgentRun["AgentRun"]:::external
    AgentRunDiscarded["AgentRunDiscarded"]:::external
    LlmProvider["LlmProvider"]:::external
    Conversation["Conversation"]:::external
    Agent["Agent"]:::external

    LlmProvider -.->|cada chamada| Usage
    AgentRun -.-> Usage
    AgentRunDiscarded -.->|mantém o gasto| Usage
    Usage --> SpendingLimit
    SpendingLimit -.->|por conversa| Conversation
    SpendingLimit -.->|por agente por dia| Agent
    SpendingLimit -->|ao atingir| SpendingLimitReached

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

Entidades tracejadas pertencem a outro contexto.

## Entidades e regras

- **`Usage`**: custo e tokens de chamadas ao modelo, com o modelo usado. O OpenRouter devolve o custo. Uma linha por chamada, com o custo em micro-dólares (1 dólar = 1.000.000).
- **`SpendingLimit`**: teto por conversa e por agente por dia, configurado no agente ([ADR 0035](../../tech-docs/decisions/0035-spending-and-content-guardrails.md)).

Regras:

- Toda chamada ao modelo registra **modelo usado**, tokens e custo, inclusive em execuções descartadas.
- O limite **por conversa** pega loop e abuso. O limite **por agente por dia** protege o bolso.
- Os limites são conferidos **antes de cada chamada ao modelo**. O dia do agente começa à meia-noite, no fuso das travas de envio da conexão da conversa.
- Ao atingir um limite: a execução para sem chamar o modelo, é feito handoff para humano (`spending_limit_reached`) e `SpendingLimitReached` é emitido com o `scope`.
- Com o limite da conversa atingido, devolver a conversa ao agente faz a próxima execução voltar para humano. Para o agente responder de novo, é preciso subir ou limpar o limite.
- `SpendingLimitReached` é um evento só, com `scope` igual a `conversation` ou `agent_daily`.
- O limite por conversa é a última barreira contra o spam que interrompe toda execução.
- **Indicadores de gasto** (`UsageInsights`, `GET /usages/insights`): somam, numa janela, o custo, os tokens e as conversas com gasto, e dizem desde quando o gasto do negócio é registrado (veja a ADR 0036).

## Eventos que emite / consome

- **Emite:** `SpendingLimitReached` (com `scope`). O handoff emite também `ConversationHandedOff`.
- **Consome:** nenhum evento. Recebe o registro de cada chamada ao modelo feita pela `AgentRun` do [agente](agent.md).

## Configuráveis

| Item | Padrão |
|---|---|
| Limite de gasto por conversa (`spendingLimitPerConversationMicroUsd`, no agente) | sem limite |
| Limite de gasto por agente por dia (`spendingLimitPerDayMicroUsd`, no agente) | sem limite |

## Requisitos

- REQ-US-01 Registrar modelo, tokens e custo
- REQ-US-02 Limite por conversa
- REQ-US-03 Limite por agente por dia
- REQ-US-04 Efeito de atingir o limite

## Fora do MVP

- Outros provedores de modelo além do OpenRouter.
- Cobrança do cliente final e pagamentos.
