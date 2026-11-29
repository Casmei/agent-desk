# 0027. O contexto do agente traz as chamadas de ferramenta das execuções anteriores

- **Status:** Aceita
- **Data:** 2026-11-29
- **Quem decidiu:** dono do projeto

## Contexto

O contexto de cada `AgentRun` leva as instruções, as skills e as últimas N mensagens da conversa (REQ-AG-05). O resultado de uma ferramenta só existe dentro da execução que a chamou: na execução seguinte, o modelo vê o que o agente respondeu, mas não os dados em que se baseou. No primeiro agente em produção, isso fez o agente consultar o estoque de novo a cada mensagem do contato ("Sim", "À vista"), porque as instruções proíbem responder sobre estoque de memória.

As chamadas já ficam guardadas em `tool_calls` (M4.3), com a execução, o nome da ferramenta, os argumentos, a resposta e a data.

## Decisão

- Ao montar o contexto, o agente lê os `ToolCall` das execuções **concluídas** (`completed`) da conversa que começaram na janela do histórico (a partir da mensagem mais antiga das N lidas). Execuções descartadas ou que falharam ficam de fora: a resposta delas não chegou ao contato.
- Cada chamada entra na ordem do tempo, entre as mensagens: uma mensagem `assistant` com a chamada (nome e argumentos) seguida de uma mensagem `tool` com o resultado, a `response` quando deu certo ou `{"error": ...}` quando falhou, como o modelo recebeu na hora.
- O id que liga a chamada ao resultado é o `id` do `ToolCall`: o id gerado pelo modelo não é guardado e o provedor só exige que o par use o mesmo id.
- A montagem é do contexto do agente (`AgentContext`), no domínio do módulo `agent`, com tipos próprios. A `application` converte as entradas para o formato do `LlmProvider`.
- O módulo `tools` continua dono de `tool_calls`. O agente lê pelo caso de uso `ListToolCallsByAgentRuns`, como já faz com as ferramentas associadas.

## Alternativas consideradas

- **Transcrição completa da execução numa tabela nova** (`agent_run_messages`): reproduz exatamente o que o modelo viu, mas duplica o que `tool_calls` guarda, exige migração e só valeria para as conversas novas.
- **Só instruir o agente a consultar menos:** reduz as chamadas, mas o agente continua sem os dados e tende a inventar ou a consultar de novo.
- **Montar as mensagens do modelo direto na `application`:** menos código, mas a regra (ordem, formato do erro, papéis) ficaria fora do domínio.

## Consequências

- O agente fica coerente entre as mensagens e não chama a ferramenta à toa. Vale também para as conversas que já existem.
- O contexto cresce com o tamanho das respostas das ferramentas: uma ferramenta que devolve muito texto pesa em toda execução enquanto estiver na janela do histórico.
- Novas fontes do contexto (resumos, memória) entram pelo `AgentContext`.
- Quem mudar o formato de `tool_calls` precisa manter o que o contexto lê.
