# Integrações

Tudo que fala com um sistema externo fica atrás de uma interface definida na `application` e implementada em `infrastructure`.

**Regra:** nada fora de `infrastructure` conhece "Evolution" ou "OpenRouter". O domínio, os casos de uso e os controllers falam em `ChannelConnector` e `LlmProvider`.

## Conector de canal (`ChannelConnector`)

Interface (classe abstrata) que o módulo `channels` expõe. Evolution é a primeira implementação. Cada conector declara o tipo de credencial que usa (`credentialType`) e recebe a credencial a cada chamada ao provedor. Ela cobre:

- **Normalizar a entrada:** transformar o webhook do provedor em uma mensagem do domínio, ignorando o que o MVP não trata (por exemplo, mensagens de grupo).
- **Enviar texto** pela conexão.
- **Enviar imagem** pela conexão, pela URL, com legenda. Na Evolution, `POST /message/sendMedia/{instância}` com `mediatype: image`; como a Evolution baixa a imagem antes de responder, essa chamada tem timeout de 30 s, e não os 5 s das outras.
- **Status** da conexão. Na Evolution, as chamadas usam o `fetch` nativo do Node com timeout de 5 s; sem resposta, timeout ou erro HTTP viram `ChannelProviderUnavailableError`, que a API devolve como `502`.
- **Capacidade opcional de "digitando"**, usada pela simulação de digitação quando o provedor a oferece.

## Provedor de modelo (`LlmProvider`)

Interface para chamar o modelo. OpenRouter é a primeira implementação, pela API compatível com OpenAI, com a credencial (`credentialType: 'openrouter'`) cadastrada pelo usuário. Os casos de uso recebem a resposta e o `Usage` (custo e tokens) sem saber qual provedor respondeu.

- O adaptador `OpenRouterLlmProvider` usa o SDK oficial `openai` com `baseURL` do OpenRouter ([ADR 0024](../decisions/0024-openai-sdk-for-openrouter.md)). O endereço vem de `OPENROUTER_BASE_URL` (padrão `https://openrouter.ai/api/v1`).
- A chave vem da [credencial](../../documents/contexts/credentials.md) do agente, que a execução busca e entrega ao provedor junto com o modelo e as mensagens. Agente sem credencial faz a execução falhar com `LlmCredentialMissingError`; erro ou recusa do provedor viram `LlmProviderUnavailableError`. Timeout de 60 s e uma nova tentativa, do próprio SDK.

## Ferramentas por webhook

O módulo `tools` expõe o caso de uso `CallTool`, que o agente usa. O pedido sai pelo `ToolCaller` (porta), implementado pelo `HttpToolCaller` com o `fetch` nativo.

- A URL da ferramenta é um URI Template (RFC 6570), preenchido com os argumentos pela biblioteca [`url-template`](https://github.com/bramstein/url-template).
- `POST`, `PUT` e `PATCH` enviam o JSON `{ tool, arguments, conversation: { id }, contact: { id, address, name } }`; `GET` e `DELETE` vão sem corpo.
- O cabeçalho da credencial `http_header` da ferramenta vai em toda chamada (veja [`security.md`](security.md)).
- A resposta (JSON ou texto) é entregue ao modelo como resultado da ferramenta.
- O timeout vem de `TOOL_WEBHOOK_TIMEOUT_MS` (padrão 10 s, validado pelo envalid).
- Timeout, erro HTTP ou de rede viram um resultado de erro claro para o modelo (`{"error":"..."}`), sem lançar exceção.
- Toda chamada fica registrada em `ToolCall` (tabela `tool_calls`).
- No `LlmProvider`, as ferramentas vão como `tools` (formato de funções da OpenAI, que o OpenRouter repassa), e a resposta traz os `toolCalls` pedidos pelo modelo.
