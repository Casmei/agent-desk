# 0024. O SDK oficial `openai` chama o OpenRouter

- **Status:** Aceita
- **Data:** 2026-11-29
- **Quem decidiu:** dono do projeto

## Contexto

O M3.5 chama o modelo pelo `LlmProvider`, e o OpenRouter é a primeira implementação, pela API compatível com OpenAI (`POST /api/v1/chat/completions`). A [ADR 0011](0011-no-agent-framework.md) proíbe framework de agente, mas a chamada precisa de um cliente HTTP. O M4 vai trocar mensagens com `tool_calls`, e o M3.6 vai precisar abortar uma chamada em andamento.

## Decisão

- O adaptador `OpenRouterLlmProvider` (`agent/infrastructure/openrouter/`) usa o SDK oficial `openai`, com `baseURL` apontando para o OpenRouter, como mostra a documentação do próprio OpenRouter.
- O endereço vem da variável `OPENROUTER_BASE_URL` (padrão `https://openrouter.ai/api/v1`), e a chave vem de `llm_provider_keys`, lida a cada chamada, porque pode ser trocada a qualquer momento.
- Nada fora da `infrastructure` conhece o SDK: os casos de uso falam com a porta `LlmProvider`, e os erros do SDK viram `LlmProviderUnavailableError`.

## Alternativas consideradas

- **`fetch` nativo:** zero dependência, mas exigiria escrever à mão os tipos da requisição, da resposta e das `tool_calls`, que é a camada própria que o projeto evita quando uma biblioteca já resolve.
- **SDK do próprio OpenRouter ou framework de agente:** o primeiro amarra o código a um provedor; o segundo contraria a ADR 0011.

## Consequências

- Os tipos de mensagens e de `tool_calls` vêm prontos para o M4, e o `AbortSignal` do SDK serve para a interrupção do M3.6.
- Trocar de provedor compatível com OpenAI é trocar a URL; um provedor com outro formato pede outro adaptador da porta `LlmProvider`.
- O SDK é mais uma dependência a manter atualizada.
