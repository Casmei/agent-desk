# Contexto: Ferramentas (`tools`)

## Propósito do contexto

Dá ao agente capacidades que ele escolhe chamar. No MVP, toda `Tool` é um webhook, e todo agente tem a `BuiltInTool` `handoff_to_human`, que passa a conversa para uma pessoa.

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    Tool["Tool"]
    BuiltInTool["BuiltInTool: handoff_to_human"]
    ToolCall["ToolCall"]
    Agent["Agent"]:::external
    AgentRun["AgentRun"]:::external
    Conversation["Conversation"]:::external
    DomainEvent["ConversationHandedOff"]:::external

    Agent -.->|associa| Tool
    Agent -.->|tem sempre| BuiltInTool
    AgentRun -.->|chama| Tool
    Tool --> ToolCall
    BuiltInTool -->|Handoff| Conversation
    BuiltInTool -.->|emite| DomainEvent

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

Entidades tracejadas pertencem a outro contexto.

## Entidades e regras

- **`Tool`**: capacidade que o agente pode chamar. Tem nome, descrição para o modelo, parâmetros (JSON Schema), método (`ToolMethod`), URL e, se precisar, uma [credencial](credentials.md) `http_header`, com o cabeçalho que vai em toda chamada (guardado cifrado).
- **`BuiltInTool`**: ferramenta que todo agente tem. No MVP, `handoff_to_human`, com motivo e resumo.
  - O motivo é `customer_asked_for_human` (o cliente pediu uma pessoa) ou `agent_cannot_help` (o agente não sabe resolver); um motivo fora da lista vira `agent_cannot_help`. O resumo é um texto livre para a pessoa que assume.
  - Ao ser chamada, a conversa vai para humano com o motivo e o resumo gravados na posse, `ConversationHandedOff` é emitido e a execução termina descartada (`handoff_requested`), sem resposta ao contato. As outras ferramentas pedidas junto com ela não são chamadas.
- **`ToolCall`**: registro de uma chamada: a execução, a ferramenta (o id fica nulo se ela for removida depois; o nome fica), os argumentos, o status (`succeeded` ou `failed`), a resposta, o erro e a duração.

Regras:

- **Cadastro:** `POST /tools`, `GET /tools`, `PATCH /tools/:toolId` e `DELETE /tools/:toolId`. O nome segue o padrão das funções do modelo (`^[a-zA-Z0-9_-]{1,64}$`), é único no negócio e não pode ser `handoff_to_human`, reservado à `BuiltInTool` (`409`). A credencial informada precisa ser do tipo `http_header` (`404`).
- **Associação ao agente:** `PUT /agents/:agentId/tools/:toolId` associa (idempotente), `DELETE` na mesma rota desassocia sem apagar a ferramenta, e `GET /agents/:agentId/tools` lista na ordem de associação. Remover a ferramenta remove as associações.
- O agente decide quando chamar as ferramentas associadas. O nome, a descrição e os parâmetros delas são expostos ao modelo. O pedido ao modelo lista as ferramentas associadas e, por último, a `BuiltInTool` `handoff_to_human`, sem cadastro.
- **URL como URI Template (RFC 6570):** os argumentos do modelo preenchem a URL, como no n8n: `https://erp.loja.com/estoque/{sku}{?cor}`. Uma URL sem marcador é chamada como está. Argumento que é objeto entra como texto JSON.
- **Contrato da chamada:** com `POST`, `PUT` ou `PATCH`, o corpo é o JSON `{ tool, arguments, conversation: { id }, contact: { id, address, name } }`. Com `GET` ou `DELETE`, não há corpo: os argumentos vão só pela URL. O cabeçalho da credencial vai em toda chamada.
- A resposta (JSON ou texto) é entregue ao modelo como resultado da ferramenta.
- Timeout (`TOOL_WEBHOOK_TIMEOUT_MS`), erro HTTP ou erro de rede: o modelo recebe um resultado de erro claro, como `{"error":"timed out after 10000 ms"}` ou `{"error":"HTTP 503"}`, e decide o que dizer. Tudo fica registrado em `ToolCall`.
- Se o modelo pede uma ferramenta que o agente não tem, recebe `{"error":"unknown tool <nome>"}`, sem chamada.
- **Iterações:** cada chamada ao modelo é uma iteração. As ferramentas pedidas antes da última iteração permitida (`maxIterations`, padrão 5) são chamadas em sequência, na ordem pedida, e o resultado volta ao modelo. Se o modelo ainda pede ferramenta na última iteração, a execução termina descartada (`max_iterations_reached`), sem enviar nada, e a conversa vai para humano com esse motivo.
- O handoff acontece quando: o cliente pede uma pessoa, o agente não sabe resolver, o limite de iterações é atingido, ou um limite de gasto é atingido. Os contextos de [travas de envio](sending-guards.md) e de [lista negra](content-guard.md) também levam a conversa a humano.
- Todo handoff emite `ConversationHandedOff`, com motivo e resumo.

## Eventos que emite / consome

- **Emite:** `ConversationHandedOff` (motivo e resumo), a cada handoff.
- **Consome:** nenhum evento. É chamado pela `AgentRun` do contexto do [agente](agent.md).

## Configuráveis

| Item | Padrão |
|---|---|
| Timeout da chamada (`TOOL_WEBHOOK_TIMEOUT_MS`, validada na subida) | 10 s |
| Máximo de iterações por execução (por agente) | 5 |
| Ferramentas associadas ao agente | nenhuma |

## Requisitos

- REQ-TL-01 Cadastrar ferramenta por webhook
- REQ-TL-02 Associar ferramentas ao agente e expô-las ao modelo
- REQ-TL-03 Contrato da chamada
- REQ-TL-04 Timeout, erros e registro da chamada
- REQ-TL-05 Máximo de iterações por execução
- REQ-TL-06 Ferramenta padrão `handoff_to_human`
- REQ-TL-07 Quando o handoff acontece

## Fora do MVP

- Ferramentas que não sejam webhook.
- Transferência entre agentes: o handoff é só para humano.
