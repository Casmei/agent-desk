# 0034. Mensagem respondida como vínculo entre mensagens

- **Status:** Aceita
- **Data:** 2026-12-03
- **Quem decidiu:** Claude, a pedido do dono do projeto

## Contexto

No WhatsApp, o contato pode responder uma mensagem anterior, que aparece citada em cima da resposta. Numa conversa real, o agente mandou fotos de três aparelhos, e o contato respondeu a foto do iPhone 12 Pro Max com "Gostei desse aqui". O agente recebeu só o texto e perguntou de qual aparelho o contato gostou.

A Evolution já manda a citação no webhook, em `data.contextInfo`: o `stanzaId` é o id externo da mensagem respondida, e o `quotedMessage` é uma cópia dela. O conector lia só o texto.

No Chatwoot, a mensagem guarda `in_reply_to` (o id interno da mensagem respondida) e `in_reply_to_external_id` em `content_attributes`. O id interno é resolvido pelo id externo quando a mensagem é gravada (`Messages::InReplyToMessageBuilder`).

## Decisão

- A entrada do canal passa a trazer o id externo da mensagem respondida (`inReplyToExternalId`). Na Evolution, é o `data.contextInfo.stanzaId`.
- O `RecordInboundMessage` procura esse id externo na mesma conversa e grava o vínculo numa coluna nova, `messages.in_reply_to_message_id`, uma FK composta com o negócio para a própria `messages`. Isso vale para a mensagem do contato e para a do humano pelo número do negócio.
- Se a mensagem respondida não está na conversa, a mensagem é gravada sem vínculo. Não guardamos o id externo solto nem a cópia (`quotedMessage`).
- O histórico do agente e a thread do inbox leem a mensagem respondida com um join, na mesma consulta das mensagens. No contexto do agente, a mensagem aparece como `[em resposta a: "<mensagem respondida>"] <texto>`. No inbox, a mensagem respondida aparece citada dentro do balão.

## Alternativas consideradas

- **Guardar a cópia do texto citado (`quotedMessage`):** cobriria a resposta a uma mensagem anterior à conexão, mas duplica conteúdo que já está na conversa e precisa entender cada tipo de mensagem do WhatsApp. Pode entrar depois, se o caso aparecer.
- **Guardar também o id externo, como o Chatwoot:** permitiria resolver o vínculo depois, mas não há caso em que a mensagem respondida chegue depois da resposta.
- **Um `jsonb` de atributos na mensagem, como o `content_attributes` do Chatwoot:** mais flexível, mas esconde uma relação que é uma FK. Uma coluna explícita é mais clara para consultas e análises.

## Consequências

- O agente entende a que mensagem o contato responde, mesmo quando ela já saiu da janela do histórico.
- A resposta a uma mensagem que não está na conversa continua sem contexto. A consequência é a mesma de antes, sem erro.
- Outro conector só precisa preencher o `inReplyToExternalId` da entrada do canal.
