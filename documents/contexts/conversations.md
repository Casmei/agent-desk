# Contexto: Conversas (`conversations`)

## Propósito do contexto

Guarda a thread entre a conexão e o contato, as mensagens e quem está no comando. É aqui que mora a convivência entre agente e humano: o dono da conversa (`ConversationOwner`) muda automaticamente quando o humano fala e volta ao agente quando o humano devolve. O anti-objetivo principal do produto, o agente responder enquanto o humano está no comando, é decidido neste contexto.

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    Contact["Contact"]
    Conversation["Conversation"]
    Message["Message"]
    MessageAuthor["MessageAuthor"]
    ConversationOwner["ConversationOwner"]
    HumanTakeover["HumanTakeover"]
    Release["Release"]
    ChannelConnection["ChannelConnection"]:::external
    Agent["Agent"]:::external
    AgentRun["AgentRun"]:::external

    ChannelConnection -.-> Conversation
    Contact --> Conversation
    Conversation --> Message
    Message --> MessageAuthor
    Conversation --> ConversationOwner
    ConversationOwner -.->|pode ser| Agent
    HumanTakeover -->|muda o dono da conversa para humano| ConversationOwner
    Release -->|muda o dono da conversa para o agente| ConversationOwner
    HumanTakeover -.->|descarta| AgentRun

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

Entidades tracejadas pertencem a outro contexto.

## Entidades e regras

- **`Contact`**: a pessoa do outro lado, identificada pelo endereço no canal: um identificador opaco, escolhido pelo conector. Guarda também os dados do canal do contato (`ContactDetails`), para exibição.
- **`Conversation`**: a thread entre uma conexão e um contato. Tem um dono da conversa atual.
- **`Message`**: uma mensagem da conversa, com direção e autor.
- **`MessageAuthor`**: `contact`, `agent` ou `human`.
- **`RepliedMessage`**: a mensagem anterior da conversa que uma mensagem responde (no WhatsApp, a mensagem citada).
- **`MessageAttachment`**: o arquivo enviado com a mensagem (por enquanto, só imagem), com a URL de onde ele saiu.
- **`ConversationOwner`**: quem está no comando agora, um agente ou humano.
- **`ConversationOwnership`**: o período em que um dono está no comando. A posse aberta é a do dono atual; as fechadas formam o histórico de quem atendeu a conversa ([ADR 0023](../../tech-docs/decisions/0023-conversation-ownership-history.md)). Toda posse guarda por que começou (`ConversationOwnershipReason`) e, quando o agente pediu o handoff, o resumo que ele deixou para o humano.
- **`HumanTakeover`**: handoff disparado porque o humano falou na conversa.
- **`Release`**: o humano devolve a conversa ao agente.
- **`ConversationRead`**: a hora em que um usuário leu a conversa pela última vez. Cada usuário tem a própria leitura.

Regras:

- Toda mensagem recebida é gravada de forma **idempotente pelo id externo**, encontrando ou criando `Contact` e `Conversation`. O id externo é único dentro da conexão: o mesmo webhook processado duas vezes resulta numa única `Message`. É a mesma busca que reconhecerá o eco das mensagens do sistema (REQ-CV-04).
- A `Message` guarda a direção (`MessageDirection`) e o autor (`MessageAuthor`), sempre coerentes entre si, e a hora do envio no canal (`sentAt`), que dá a ordem da conversa mesmo quando os webhooks chegam atrasados.
- **Enviar uma mensagem** ([ADR 0022](../../tech-docs/decisions/0022-conversation-records-queue-delivers.md)): a conversa grava a mensagem de saída (`outbound`) com `status = pending` e agenda a entrega na fila. O canal entrega e devolve o resultado: `sent`, com o id externo, ou `failed`. Pela API de gestão, o humano envia em `POST /conversations/:conversationId/messages`, com o autor `human`; no M3, o agente usa o mesmo caminho.
- O conteúdo é o texto que foi escrito. A mensagem de áudio é gravada com o conteúdo fixo `[mensagem em áudio]`, porque no MVP o áudio não é baixado nem transcrito.
- **Anexo:** uma mensagem enviada pode levar uma imagem (`MessageAttachment`). O conteúdo é a legenda. O anexo é gravado junto com a mensagem e guarda a URL de onde a imagem foi enviada, sem cópia do arquivo. A decisão está na [ADR 0031](../../tech-docs/decisions/0031-message-attachments.md).
- **Mensagem respondida:** quando o contato (ou o humano, pelo número do negócio) responde uma mensagem anterior, a entrada do canal traz o id externo da mensagem respondida. O `RecordInboundMessage` procura esse id na mesma conversa e grava o vínculo (`inReplyToMessageId`), como o `in_reply_to` do Chatwoot. Se a mensagem respondida não está na conversa (por exemplo, é anterior à conexão), a mensagem é gravada sem vínculo. A decisão está na [ADR 0034](../../tech-docs/decisions/0034-replied-message.md).
- O `Contact` é **único por conexão e endereço**, e a `Conversation` é **única por conexão e contato**. Uma mensagem de um endereço novo cria os dois; as seguintes reutilizam. Dois webhooks simultâneos do mesmo endereço não duplicam nada.
- A mensagem do próprio número (`own_message`) chega a este contexto pelo caso de uso `RecognizeEcho`: se a conexão já tem uma mensagem com o mesmo id externo, ela é o eco de uma mensagem enviada pelo sistema e é ignorada. Se o eco chega antes de o id externo ser gravado, ele é reconhecido pela mensagem de saída ainda `pending` com o mesmo texto para o mesmo contato. A que não é eco é a fala do humano e vai ao `RecordInboundMessage` com autor `human`.
- O dono da conversa nova é configurável (agente ou humano). O padrão é o agente, se houver um agente configurado; senão, humano. Assim, o dono sempre é alguém que existe, e as conversas anteriores ao primeiro agente (M3) ficam com o humano até ele devolvê-las. A configuração é o campo `takesNewConversations` do agente (padrão `true`): desligado, as conversas novas nascem com humano. Trocar a configuração não muda as conversas existentes.
- **Humano assume automaticamente:** chega pelo conector uma mensagem enviada pelo número do negócio que não foi enviada pelo sistema, e isso é um `HumanTakeover`. A mensagem é gravada como saída (`outbound`), com autor `human`, status `sent` e o id externo do canal.
  - Se o dono é o agente, a posse dele é fechada e uma posse `human` é aberta, na mesma transação. A troca vem **antes** de gravar a mensagem: um webhook repetido acha a mensagem já gravada e a toma por eco, então, se a troca viesse depois, uma falha entre as duas deixaria o agente no comando.
  - Se o dono já é humano, só a mensagem é gravada.
  - Se o humano escreve para um número que ainda não tem conversa, a conversa nasce com dono humano.
  - A `AgentRun` em andamento é descartada com `human_takeover` porque a janela de debounce e a entrega conferem o dono de novo antes de agir.
  - A nova posse grava o motivo `human_takeover`, e o contexto emite `ConversationTakenOver` (veja [eventos](events.md)), não `ConversationHandedOff`: o humano já está na conversa, então o aviso de handoff não sai. Isso vale também para o humano que assume pelo painel.
- **Mensagem para um número (`SendMessageToAddress`):** o envio automático para um número que não é o contato do evento, como o aviso de handoff. Acha ou cria o contato e a conversa desse número (a conversa nasce com dono humano) e envia nela, como mensagem do agente.
- **Handoff (`HandOffConversation`):** é o único caminho do agente para o humano. Os outros contextos pedem o handoff por ele, com o motivo (`customer_asked_for_human`, `agent_cannot_help`, `max_iterations_reached`, `daily_limit_reached`, `agent_run_failed` ou `human_takeover`) e, se houver, o resumo. Se a conversa já é do humano, nada muda e nada é emitido.
- Para distinguir, toda mensagem que o sistema envia é registrada com o id externo. O eco que volta pelo webhook é reconhecido e ignorado, inclusive quando chega antes de o envio terminar.
- **Ler as conversas (inbox):** pela API de gestão, `GET /conversations` lista as conversas pela última mensagem, com busca e filtro por dono; `GET /conversations/:conversationId` mostra uma conversa (contato, dono e última mensagem); `GET /conversations/:conversationId/messages` traz as mensagens da mais nova para a mais antiga, paginadas por cursor, cada uma com o seu anexo (`attachment`, com o tipo e a URL, ou nulo), para o inbox mostrar a foto com a legenda, e com a mensagem respondida (`inReplyTo`, com o autor, o conteúdo e se é áudio ou foto, ou nulo), para o inbox mostrá-la citada em cima da resposta; e `GET /conversations/:conversationId/ownerships` traz o histórico de posse, da mais antiga até a do dono atual, para o inbox mostrar na thread quando o humano assumiu e quando devolveu. O "assumiu" e o "devolveu" não são mensagens: saem do histórico de posse.
- **Conversa lida (`ConversationRead`):** por `POST /conversations/:conversationId/read`, o inbox marca a conversa como lida pelo usuário logado, com a hora atual; marcar de novo só avança a hora. Na lista, cada conversa vem com `unread`: verdadeiro se o usuário nunca a leu ou se a última mensagem (`lastMessageAt`), de qualquer autor, chegou depois da leitura. A leitura de um usuário não muda a de outro.
- **Humano assume pelo painel:** por `POST /conversations/:conversationId/takeover` (o botão "Assumir conversa" do inbox). Também é um `HumanTakeover`: o dono da conversa passa a ser humano e o agente fica inerte. Responder pelo painel não assume sozinho, porque a mensagem sai pelo sistema e o eco dela é ignorado; por isso o inbox só mostra o composer quando o dono é humano. A resposta diz o dono e se houve troca (`takenOver`).
- **Devolver ao agente (`Release`):** por `POST /conversations/:conversationId/release` (o botão "Devolver ao agente" do inbox). A conversa volta para o **último agente que foi dono dela**, lido do histórico de posse; assim, com vários agentes no futuro, ela volta para quem a atendia. A resposta diz o dono e se houve troca (`released`).
  - Se a conversa já é do agente, nada muda, e a resposta vem com `released: false`.
  - Se a conversa nunca teve agente (nasceu humana, antes do M3 ou porque o humano começou a conversa pelo celular), a resposta é `409`.
  - As mensagens que chegaram com o humano no comando não são respondidas depois da devolução: só a próxima mensagem do contato abre a `DebounceWindow`.
- Enquanto o dono da conversa é humano, as mensagens do contato são gravadas normalmente e o agente não age: não abre `DebounceWindow`, não inicia `AgentRun` e não envia nada.
- No MVP, o dono da conversa é "um agente" ou "humano", e não "o agente", para não impedir vários agentes no futuro.
- **Indicadores das conversas** (`ConversationInsights`, `GET /conversations/insights`): numa janela e no fuso pedidos, contam as conversas, as resolvidas pelo agente, os handoffs do agente ou do sistema (sem o `HumanTakeover`, que é contado à parte), as mensagens por hora ou dia e o que aguarda um humano agora (veja a ADR 0036).

## Eventos que emite / consome

- **Emite:** `MessageReceived`, `ConversationHandedOff` no handoff feito pelo agente ou pelo sistema e `ConversationTakenOver` no `HumanTakeover`.
- **Consome:** nenhum evento. Recebe a mensagem normalizada do contexto de [canais](channels.md) e pedidos de handoff dos contextos do agente, de [ferramentas](tools.md), de [travas de envio](sending-guards.md) e de [lista negra](content-guard.md).

## Configuráveis

| Item                                         | Padrão                                                 |
| -------------------------------------------- | ------------------------------------------------------ |
| Dono de uma conversa nova (agente ou humano) | agente, se houver um agente configurado; senão, humano |

O tempo da `DebounceWindow` não é configurado aqui: no MVP é um padrão fixo de 8 s (ver [agente](agent.md)).

## Requisitos

- REQ-CV-01 Gravar a mensagem de forma idempotente
- REQ-CV-02 Dono da conversa inicial configurável
- REQ-CV-03 Humano assume ao falar
- REQ-CV-04 Reconhecer o eco das mensagens do sistema
- REQ-CV-05 Devolver a conversa ao agente
- REQ-CV-06 Agente inerte com dono da conversa humano

## Fora do MVP

- Vários agentes e transferência entre agentes. O handoff é só do agente para humano.
- Lista de bloqueio de contatos e modo teste.
- Botão de devolução na interface: no MVP, só o endpoint de API.
