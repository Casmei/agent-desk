# Contexto: Agente (`agent`)

## Propósito do contexto

Configura o único `Agent` de cada negócio no MVP e executa o seu ciclo: juntar as mensagens do contato (debounce), montar o contexto, chamar o modelo, chamar ferramentas e enviar a resposta com naturalidade. Também decide quando uma execução é interrompida ou descartada.

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    Agent["Agent"]
    Skill["Skill"]
    DebounceWindow["DebounceWindow"]
    AgentRun["AgentRun"]
    AgentRunDiscarded["AgentRunDiscarded"]
    TypingSimulation["TypingSimulation"]
    LlmProvider["LlmProvider"]
    Tool["Tool"]:::external
    BuiltInTool["BuiltInTool"]:::external
    Conversation["Conversation"]:::external
    ConversationOwner["ConversationOwner"]:::external
    Usage["Usage"]:::external

    Agent --> Skill
    Agent -.-> Tool
    Agent -.-> BuiltInTool
    Conversation -.-> DebounceWindow
    DebounceWindow --> AgentRun
    Agent --> AgentRun
    AgentRun -->|chama o modelo| LlmProvider
    AgentRun --> AgentRunDiscarded
    AgentRun --> TypingSimulation
    AgentRun -.->|verifica| ConversationOwner
    AgentRun -.->|registra| Usage

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

Entidades tracejadas pertencem a outro contexto.

## Entidades e regras

- **`Agent`**: nome, modelo, instruções, skills, ferramentas, limites e parâmetros.
- **`Skill`**: bloco de instrução nomeado e reutilizável, associado ao agente. Tem nome (único no negócio) e instruções. A API de gestão cria em `POST /skills`, lista em `GET /skills`, atualiza em `PATCH /skills/:skillId` e remove em `DELETE /skills/:skillId`.
- **`DebounceWindow`**: tempo de espera para juntar mensagens seguidas do contato.
- **`AgentRun`**: um ciclo do agente sobre um lote de mensagens (chamadas ao modelo, ferramentas, resposta, custo).
- **`AgentRunDiscarded`**: execução que não enviou, com motivo (`superseded_by_new_message` ou `human_takeover`).
- **`TypingSimulation`**: "digitando…" mais um atraso proporcional ao tamanho da mensagem.
- **`ReplyPart`**: uma das mensagens curtas em que a resposta é entregue, para o contato não receber um textão.
- **`LlmProvider`**: interface para chamar o modelo. O OpenRouter é a primeira implementação.
- **Credencial do agente:** o agente aponta para uma [credencial](credentials.md) do tipo `openrouter` (`credentialId`, informado ao criar ou atualizar o agente). Uma credencial que não existe ou é de outro tipo responde `404`. Sem credencial, o agente não responde.

Regras:

- Se o dono da conversa é o agente, a mensagem do contato abre a `DebounceWindow` ou a **reinicia**.
- A janela fica na fila (modo debounce do BullMQ): cada mensagem nova da conversa substitui o fechamento agendado e recomeça os 8 s. Um webhook repetido não reinicia a janela. O desenho está em [`tech-docs/design/debounce-window.md`](../../tech-docs/design/debounce-window.md).
- Ao fechar a janela, uma `AgentRun` começa. **Antes de começar, o dono da conversa é verificado de novo**: se virou humano, nada acontece.
- Só existe **uma execução por conversa por vez**.
- **Lote da execução:** ao fechar a janela, a `AgentRun` recebe todas as mensagens do contato enviadas depois do lote da execução anterior (todas, se é a primeira). Ela guarda até quando o lote vai (`batchUntil`), e a próxima começa dali. Sem mensagem nova, nenhuma execução começa. Se já há uma execução rodando na conversa, a janela que fecha não inicia outra.
- Se chega mensagem nova do contato enquanto a execução ainda não enviou a resposta (pensando, chamando ferramenta ou "digitando"), a execução é **interrompida** (a chamada ao modelo é abortada quando possível). A nova janela começa e a próxima execução recebe **todas** as mensagens juntas.
- **Como a interrupção é percebida:** a execução confere se chegou mensagem do contato depois do lote em dois pontos: logo depois da resposta do modelo e depois da espera da digitação. A chamada ao modelo não é abortada no meio (a resposta dela é descartada). Ao terminar qualquer execução, se há mensagem do contato sem resposta, a janela de debounce é reaberta, e a próxima execução recebe tudo.
- **Proteção contra spam:** há um máximo de interrupções seguidas por conversa. Ao atingir, a próxima execução não é mais interrompida e envia a resposta. As mensagens que chegarem nesse meio tempo entram na execução seguinte. O limite de gasto por conversa é a última barreira.
- Antes de enviar a resposta, e depois da espera da digitação, o dono da conversa é verificado **mais uma vez**. Se mudou, a resposta não sai.
- Toda execução que não chega a enviar é registrada como **descartada**, com o motivo e os tokens e o custo gastos.
- **Contexto** da execução (`AgentContext`): instruções do agente, skills, as últimas N mensagens da conversa, as chamadas de ferramenta das execuções concluídas nesse trecho e a descrição das ferramentas.
- **Ferramentas do agente:** as [ferramentas](tools.md) associadas vão ao modelo em toda chamada. Quando o modelo pede uma, a execução a chama e devolve o resultado, até o máximo de iterações; passou dele, a execução termina descartada com `max_iterations_reached`.
- **Skills do agente:** a skill é associada em `PUT /agents/:agentId/skills/:skillId` e desassociada em `DELETE` na mesma rota, sem ser apagada; `GET /agents/:agentId/skills` lista as associadas. Nas instruções do agente, cada skill associada vira uma seção `## <nome>` depois do texto-base, na ordem em que foi associada. Uma skill desassociada não aparece. Remover a skill remove as associações dela.
- **Montagem do contexto:** as instruções do agente com as skills associadas vão como mensagem de sistema. Depois vêm as últimas N mensagens da conversa até o fim do lote, da mais antiga para a mais nova: as do contato como `user`; as do agente e do humano como `assistant`, porque os dois falam pelo número do negócio.
- **Chamadas anteriores no contexto:** entre as mensagens, na ordem do tempo, entram as chamadas de ferramenta das execuções `completed` da conversa que começaram a partir da mensagem mais antiga do histórico. Cada uma vai como a chamada (`assistant`, com nome e argumentos) seguida do resultado (`tool`): a resposta, ou `{"error": ...}` se falhou, como o modelo recebeu na hora. Assim o agente não repete uma consulta só porque mudou de mensagem. Execuções descartadas ou que falharam ficam de fora. A decisão está na [ADR 0027](../../tech-docs/decisions/0027-tool-calls-in-agent-context.md).
- **Entrega da resposta:** com a resposta do modelo, o agente confere primeiro as travas de envio ([sending-guards](sending-guards.md)): com a pausa ligada ou o limite do dia atingido, nada é enviado e a execução termina descartada (`sending_paused` ou `daily_limit_reached`). Depois, mostra "digitando…" (se o conector tiver a capacidade) e espera o tempo da simulação: 25 caracteres por segundo, no mínimo 1 s e no máximo 8 s. Depois da espera, confere o dono de novo. Se o agente ainda é o dono, a resposta vai pelo mesmo caminho do envio do humano, com autor `agent`. Se virou humano, nada é enviado, e a execução termina `discarded` com `human_takeover`.
- **Fim da execução:** com a resposta entregue, a execução termina `completed`. Com erro ou recusa do provedor, com a resposta fora do formato estruturado, ou com o agente sem credencial, termina `failed`, e nada é enviado. Uma execução que segue `running` há mais de 5 minutos (o processo caiu no meio) é marcada `failed` quando a próxima janela da conversa fecha, para não travar a conversa.
- O modelo pode chamar ferramentas em sequência até o máximo de iterações por execução. Passou disso, a execução termina e é feito handoff para humano.
- A resposta final é enviada pelo conector como texto, **em partes** (`ReplyPart`):
  - O modelo responde num formato estruturado (JSON Schema): a lista de partes, na ordem de envio. Cada parte é um texto ou uma foto com legenda. O próprio formato orienta o modelo a escrever como uma pessoa no WhatsApp, de 1 a 4 mensagens curtas, e a usar só fotos cuja URL veio de uma ferramenta. A decisão está na [ADR 0030](../../tech-docs/decisions/0030-structured-agent-reply.md).
  - Textos vazios são ignorados. Com mais de 4 textos, os que passam vão juntos no 4º, separados por linha em branco: nada do texto se perde.
  - **Foto:** só sai se a URL dela apareceu no resultado de alguma ferramenta que o modelo viu (nesta execução ou nas chamadas anteriores do contexto), de qualquer ferramenta. Assim o modelo não inventa um link. O endereço (a URL sem a query) precisa ser idêntico; a foto sai com a URL exata que a ferramenta devolveu, porque o modelo costuma errar ao copiar o token longo de uma URL assinada. Uma foto fora disso, ou além da 3ª, é descartada, com log de aviso (`agent reply images dropped`) que traz os endereços descartados (`droppedImageUrls`), sem a query. A foto vira uma mensagem do agente com [anexo](conversations.md) de imagem e a legenda como texto, e a digitação antes dela usa o tamanho da legenda.
  - Uma resposta fora do formato, ou sem nenhum texto, faz a execução terminar `failed`, sem enviar nada.
  - O agente precisa de um modelo do OpenRouter com suporte a structured outputs.
  - Cada parte é gravada como uma mensagem do agente na conversa e tem a própria simulação de digitação.
  - As travas de envio são conferidas uma vez, antes da primeira parte. O dono da conversa é conferido antes de **cada** parte.
  - A interrupção por mensagem nova do contato só vale até a primeira parte sair. Depois dela, a sequência termina de ser enviada.
  - Se o humano assume no meio da sequência, as partes que faltam não saem, e a execução termina `completed`, porque já enviou alguma coisa.
  - No MVP, o formato e o limite de 4 são fixos. Configurá-los por agente está no [roadmap](../roadmap.md).
- Sem frameworks de agente: a chamada é direta à API compatível com OpenAI do OpenRouter, atrás da interface `LlmProvider`.
- **Foto no histórico:** uma mensagem com imagem aparece no contexto como "[foto enviada] <legenda>". O modelo não vê a imagem, só que ela saiu com aquela legenda, para não mandar a mesma foto de novo.
- **Mensagem respondida no histórico:** quando o contato responde uma mensagem anterior, a mensagem aparece no contexto como `[em resposta a: "<mensagem respondida>"] <texto>`, com a mensagem respondida escrita como no resto do histórico (uma foto vira "[foto enviada] <legenda>"). Assim o agente sabe de qual produto o contato fala quando ele responde a foto com "gostei desse aqui", mesmo que a foto já tenha saído da janela do histórico.
- **Áudio:** o agente recebe a indicação de que há um áudio que ele não consegue ouvir. No contexto, a mensagem de áudio vira o texto "[O contato mandou um áudio, e você não consegue ouvir áudios. Peça, com gentileza, que ele escreva a mensagem.]", no lugar do conteúdo fixo gravado na conversa.
- **Simulação de digitação:** antes de enviar cada mensagem, mostra "digitando…" (se o conector suporta) e espera um tempo proporcional ao tamanho da mensagem.
- **Ordem do envio automático:** lista negra, travas de envio e simulação de digitação, com o dono da conversa verificado logo antes de enviar.
- Quando a execução falha (erro do provedor de modelo, por exemplo), a falha é registrada, `AgentRunFailed` é emitido e a conversa passa para humano (`agent_run_failed`).
- **Indicadores das execuções** (`AgentRunInsights`, `GET /agent-runs/insights`): contam, numa janela, as execuções terminadas por status e os descartes por motivo. A execução não guarda o motivo da falha (veja a ADR 0036).

## Eventos que emite / consome

- **Emite:** `AgentRunFailed`. Pede handoff (`ConversationHandedOff`) quando o limite de iterações é atingido e quando a execução falha.
- **Consome:** mensagens do contato gravadas no contexto de [conversas](conversations.md). Reage a mudanças do dono da conversa (`human_takeover` descarta a execução em andamento).

## Configuráveis

Todos por agente, exceto o tempo do debounce e os parâmetros da simulação de digitação, que no MVP são padrões fixos (8 s de debounce; velocidade humana de digitação, com teto). Configurá-los por conexão está no [roadmap](../roadmap.md).

| Item                                                | Padrão                   | Faixa aceita                                   |
| --------------------------------------------------- | ------------------------ | ---------------------------------------------- |
| Nome, modelo (entre os do OpenRouter) e instruções  | sem padrão, obrigatórios | nome até 100 caracteres; instruções até 20 mil |
| Mensagens de histórico (N)                          | 20                       | 1 a 100                                        |
| Máximo de iterações por execução                    | 5                        | 1 a 20                                         |
| Máximo de interrupções seguidas por conversa        | 3                        | 1 a 10                                         |
| Assume as conversas novas (`takesNewConversations`) | sim                      | sim ou não                                     |

A API de gestão cria o agente em `POST /agents`, lista em `GET /agents` e atualiza só os campos informados em `PATCH /agents/:agentId`. No MVP existe **no máximo um agente por negócio**: criar um segundo responde 409. As instruções são o texto-base do agente; os blocos reutilizáveis são as skills (`Skill`).

## Requisitos

- REQ-AG-01 Configurar o agente
- REQ-AG-02 Skills e associação ao agente
- REQ-AG-03 Janela de debounce
- REQ-AG-04 Uma execução por conversa e dono da conversa verificado ao começar
- REQ-AG-05 Executar a AgentRun
- REQ-AG-06 Interromper por mensagem nova
- REQ-AG-07 Máximo de interrupções seguidas
- REQ-AG-08 Dono da conversa verificado antes de enviar
- REQ-AG-09 Simulação de digitação
- REQ-AG-10 Áudio vira indicação para o agente
- REQ-AG-11 Ordem do envio automático
- REQ-AG-12 Resposta em partes

## Fora do MVP

- Vários agentes, agente roteador e transferência entre agentes.
- Frameworks de agente (LangChain, LangGraph e afins).
- Outros provedores de modelo além do OpenRouter.
- Transcrição de áudio.
- Skill interna que melhora as instruções escritas por não-programadores.
