# 0030. A resposta do agente vem em partes estruturadas

- **Status:** Aceita
- **Data:** 2026-11-30
- **Quem decidiu:** dono do projeto

## Contexto

A resposta do agente é entregue em mensagens curtas (`ReplyPart`, REQ-AG-12). A primeira versão pedia ao modelo, por uma instrução fixa no fim das instruções, que separasse as mensagens com uma linha em branco, e o sistema quebrava o texto nelas. Em produção, a Duda não quebrou as respostas: as instruções do próprio agente ("responda em uma ou duas frases") pesaram mais que a instrução de formato. Um formato pedido no prompt é probabilístico, e as instruções de cada negócio podem passar por cima dele.

O próximo passo do agente é mandar foto com legenda no meio da resposta ("olha o que tenho", foto, "qual te chamou atenção?"). Isso pede que cada parte tenha um tipo e que a ordem seja exatamente a que o modelo escolheu.

Os provedores do `openai/gpt-6-luna` no OpenRouter declaram `structured_outputs` junto com `tools`. Um teste real (2026-11-30) mostrou o modelo chamando a ferramenta com o `response_format` ligado e, depois do resultado, respondendo no JSON pedido, na ordem certa.

## Decisão

- O modelo responde num JSON Schema (`response_format` do tipo `json_schema`, com `strict`): um objeto com `parts`, a lista de mensagens na ordem de envio. Cada parte tem `type` (`text`, por enquanto) e `text`.
- O schema mora no domínio do `agent` (`REPLY_FORMAT`, em `reply-parts.ts`). A porta `LlmProvider` recebe um `replyFormat` genérico (nome e schema) e o adaptador do OpenRouter só o repassa.
- A orientação de estilo ("de 1 a 4 mensagens curtas, como uma pessoa no WhatsApp") vai na `description` do schema. A instrução fixa no fim das instruções do agente deixa de existir.
- O domínio lê as partes (`replyParts`): ignora partes vazias e junta o que passar de 4 na última. Uma resposta fora do formato, ou sem nenhum texto, é `InvalidAgentReplyError`: a execução termina `failed` e **nada é enviado**. Não há nova tentativa.

## Alternativas consideradas

- **Separar por linha em branco, com instrução no prompt:** foi a primeira versão e falhou em produção pelo motivo acima. Reforçar o prompt continuaria probabilístico.
- **Ferramenta padrão para enviar cada mensagem ou foto:** a ferramenta é chamada antes do texto final, e a ordem entre foto e texto ficaria ambígua.
- **Tentar de novo quando o JSON vem inválido:** mais código para um caso que o `strict` do provedor já evita; se aparecer na prática, entra depois.

## Consequências

- O formato da resposta não depende mais das instruções de cada negócio.
- O agente passa a exigir um modelo com suporte a structured outputs no OpenRouter. Um modelo sem suporte faz as execuções falharem; isso precisa ser conferido ao escolher o modelo do agente.
- Um tipo de parte novo (a foto com legenda) é uma variante a mais no schema e na entrega, sem mudar o mecanismo.
- As respostas antigas do agente continuam no histórico como texto comum; só a resposta nova é pedida em JSON.
