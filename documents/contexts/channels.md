# Contexto: Canais (`channels`)

## Propósito do contexto

Isola o acesso ao WhatsApp atrás de uma interface de canal. O contexto recebe o webhook do provedor, normaliza para um formato único, descarta o que o produto ignora (grupos, ligações e status) e envia texto e imagem pela conexão. A Evolution é apenas o primeiro conector: nenhuma parte do domínio a conhece pelo nome.

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    Channel["Channel"]
    ChannelConnector["ChannelConnector"]
    ChannelConnection["ChannelConnection"]
    Contact["Contact"]:::external
    Conversation["Conversation"]:::external
    Message["Message"]:::external

    Channel --> ChannelConnector
    ChannelConnector -->|conecta| ChannelConnection
    ChannelConnection -->|recebe e envia| Message
    Contact -.->|identificado pelo endereço| Channel
    Conversation -.->|usa| ChannelConnection

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

Entidades tracejadas pertencem a outro contexto ([conversas](conversations.md)).

## Entidades e regras

- **`Channel`**: tipo de meio de comunicação (WhatsApp; no futuro, Instagram).
- **`ChannelConnector`**: implementação de um provedor de canal (Evolution; no futuro, OpenWA, GOWA, Z-API, Meta e Baileys). É uma interface com adaptadores.
- **`ChannelConnection`**: o número (ou a conta) do negócio conectado por um conector. Guarda o canal, o conector e a configuração própria da conexão (na Evolution, o nome da instância), e aponta para a [credencial](credentials.md) que dá acesso ao provedor (na Evolution, a URL e a chave de API).

- **Registro da conexão:** `POST /channel-connections/evolution` recebe `{ credentialId, instanceName }`. A credencial precisa ser do tipo que o conector usa (`evolution`); senão, a resposta é `404`. Cada conector declara o tipo de credencial que usa.

Regras:

- O conector recebe o webhook do provedor e o **normaliza** para um formato único do canal, distinguindo: mensagem do contato (texto ou áudio), mensagem enviada pelo próprio número do negócio (`fromMe`), ligação, grupo e status.
- O webhook da Evolution chega em `POST /webhooks/evolution/:connectionId` com o header `x-webhook-token`. O token é devolvido uma vez, no registro da conexão; configure-o nos `headers` do `/webhook/set/{instance}` da Evolution.
- **A conexão diz o negócio:** o webhook não tem usuário logado. A mensagem recebida vai para o [negócio](businesses.md) dono da conexão, e tudo o que ela cria (contato, conversa, execução do agente, envio) fica nesse negócio.
- O resultado da normalização é uma [`ChannelInbound`](../ubiquitous-language.md). Imagens e Canais do WhatsApp (`@newsletter`) viram `unsupported`.
- **Endereço do contato:** o conector entrega o endereço principal (`contactAddress`) e, se houver, um endereço alternativo (`contactAlternativeAddress`). Para o domínio, os dois são identificadores opacos do contato no canal. No WhatsApp, o principal é o id de privacidade (`@lid`) sempre que ele vier, no `remoteJid` ou no `remoteJidAlt`; sem LID, o principal é o JID do telefone (`@s.whatsapp.net`). O alternativo é o JID do telefone quando o principal é o LID. Ele servirá para encontrar o contato gravado antes da troca para o LID; no MVP, as conversas ainda não o usam (ver o [roadmap](../roadmap.md)).
- **Dados do canal do contato** (`ContactDetails`): os dados de exibição do contato, num formato próprio de cada canal, discriminado pelo campo `channel`. No WhatsApp: `{ channel: 'whatsapp', profileName, phone }`, os dois últimos opcionais. O `profileName` é o nome que a pessoa colocou no perfil (o `pushName` da Evolution), e o `phone` vem em E.164 (`+5511900000001`). O telefone falta quando só o LID é conhecido, como no contato que fala por nome de usuário.
- **Mensagem respondida:** quando a mensagem responde outra, a entrada do canal traz o id externo da mensagem respondida (`inReplyToExternalId`). Na Evolution, ele vem em `data.contextInfo.stanzaId`. A cópia da mensagem citada (`quotedMessage`) é ignorada: a conversa já tem a mensagem respondida.
- Na mensagem enviada pelo próprio número, o `pushName` é o nome do negócio, e por isso ela nunca traz `profileName`. Os endereços e o telefone são os do contato.
- **A mensagem do contato é entregue às [conversas](conversations.md) dentro do próprio webhook,** pelo caso de uso `RecordInboundMessage`, que a `application` de `conversations` expõe. O webhook só responde 200 depois de gravar; se a gravação falhar, ele responde erro e o provedor tenta de novo, e a gravação idempotente cobre a repetição. A mensagem enviada pelo próprio número vai às conversas pelo caso de uso `RecognizeEcho`, que diz se ela é o eco de uma mensagem do sistema.
- Grupos, ligações e status/broadcast são **descartados, com log**. O agente nunca responde a eles. O mesmo vale para os Canais do WhatsApp (`@newsletter`), o conteúdo que o MVP não trata (imagem, figurinha) e os outros eventos do provedor. A linha de log `channel inbound discarded` traz o motivo (`InboundDiscardReason`, no [glossário](../ubiquitous-language.md)).
- **Status da conexão** (`ChannelConnectionStatus`): o usuário consulta pela API de gestão (`GET /channel-connections/:id/status`) o status que o provedor informa: `connected`, `connecting` ou `disconnected`. Na Evolution, `open` é `connected` e `close` é `disconnected`. Se o provedor não responde em 5 s ou responde com erro, a API devolve `502` com uma mensagem clara, sem cair.
- O conector envia texto, ou imagem com legenda quando a mensagem tem um [anexo](conversations.md) de imagem, e devolve o id externo do provedor. A imagem vai pela URL do anexo, e o provedor a baixa na hora do envio. Quem chama é o consumidor da fila `message-delivery`, que entrega as mensagens de saída gravadas pelas [conversas](conversations.md) ([ADR 0022](../../tech-docs/decisions/0022-conversation-records-queue-delivers.md)): ele envia, grava `sent` com o id externo e, depois de 3 tentativas sem sucesso, grava `failed`, com log de erro. Uma mensagem que já não está `pending` não é enviada de novo. Esse id permite reconhecer o eco da mensagem depois.
- O número do negócio é o número conectado (`ChannelConnection`). O humano "fala na conversa" quando responde pelo WhatsApp desse mesmo número (celular ou WhatsApp Web).
- O eco de uma imagem enviada pelo sistema chega como conteúdo que o MVP não trata e é descartado na normalização, sem virar "humano assumiu".
- O eco de uma mensagem enviada pelo sistema pode chegar antes de o envio terminar. O `RecognizeEcho` trata esse caso pela mensagem de saída ainda `pending` (ver [conversas](conversations.md)).
- O "digitando…" é uma **capacidade opcional** do conector. Um conector sem ela só aplica o atraso da simulação de digitação.
- O usuário consulta o status da conexão pela API de gestão.

- **"Digitando…" (capacidade opcional do conector, REQ-CH-07):** o pedido chega pela fila de entrega, como o job `show-typing`, sem novas tentativas (perder um "digitando…" não faz mal). O conector que tem a capacidade mostra a presença ao contato; na Evolution, `POST /chat/sendPresence/{instância}` com `presence: composing`. Sem a capacidade, nada é enviado, e o atraso da simulação continua valendo.

## Eventos que emite / consome

- **Emite:** nenhum evento do domínio próprio. O resultado da normalização segue para o contexto de [conversas](conversations.md), que grava a mensagem.
- **Consome:** nenhum evento. Recebe pedidos de envio de texto e imagem e de presença "digitando" dos outros contextos.

## Configuráveis

- Dados da conexão com a Evolution, informados pela API de gestão em `POST /channel-connections/evolution`: URL do servidor (`baseUrl`), nome da instância (`instanceName`) e chave de API (`apiKey`). A resposta traz a conexão sem a chave.
- As conexões registradas são listadas em `GET /channel-connections`, sem nenhum segredo.
- O token de acesso da Evolution é guardado cifrado.

O tempo da janela de debounce e os parâmetros da simulação de digitação **não ficam na conexão**: no MVP são padrões fixos (ver [agente](agent.md)). Configurá-los por conexão está no [roadmap](../roadmap.md).

O spec não define valores padrão para os dados da conexão com a Evolution.

## Requisitos

- REQ-CH-01 Conector desacoplado
- REQ-CH-02 Registrar a conexão
- REQ-CH-03 Normalizar o webhook do provedor
- REQ-CH-04 Ignorar grupos, ligações e status
- REQ-CH-05 Enviar texto e registrar o id externo
- REQ-CH-06 Consultar o status da conexão
- REQ-CH-07 "Digitando…" como capacidade opcional

## Fora do MVP

- Outros conectores além da Evolution (OpenWA, GOWA, Z-API, Meta e Baileys) e o canal Instagram.
- Prospecção ativa, campanhas e importação de contatos.
- Transcrição de áudio: o áudio é só registrado como mensagem de áudio.
