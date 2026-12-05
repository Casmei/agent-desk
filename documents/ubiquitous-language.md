# Linguagem ubíqua (glossário)

> **Regra:** termo novo entra aqui no mesmo PR que o usa.

Este glossário é **lei**: todo nome no código, no banco, nos logs e nos documentos segue ele.

"Handoff" fica em inglês também na documentação, porque é o termo que o dono já usa.

## Termos

| Termo (pt)                       | Nome no código            | Definição                                                                                                                                                                                                                |
| -------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Canal                            | `Channel`                 | Tipo de meio de comunicação (WhatsApp; no futuro, Instagram).                                                                                                                                                            |
| Conector                         | `ChannelConnector`        | Implementação de um provedor de canal (Evolution; no futuro, OpenWA, GOWA, Z-API, Meta, Baileys). Interface + adaptadores.                                                                                               |
| Conexão                          | `ChannelConnection`       | O número (ou o perfil) do negócio conectado por um conector. Guarda o canal, o conector, a configuração própria da conexão (na Evolution, a instância) e aponta para a credencial que dá acesso ao provedor.             |
| Status da conexão                | `ChannelConnectionStatus` | O estado da conexão informado pelo provedor: `connected`, `connecting` ou `disconnected`.                                                                                                                                |
| Entrada do canal                 | `ChannelInbound`          | O que chega do provedor do canal (webhook) traduzido para o formato único do canal: mensagem do contato, mensagem do próprio número, grupo, ligação, status ou algo não suportado.                                       |
| Contato                          | `Contact`                 | A pessoa do outro lado, identificada pelo endereço no canal: um identificador opaco, escolhido pelo conector (no WhatsApp, o LID ou o JID do telefone).                                                                  |
| Dados do canal do contato        | `ContactDetails`          | Dados de exibição do contato, num formato próprio de cada canal (no WhatsApp, o nome do perfil e o telefone).                                                                                                            |
| Conversa                         | `Conversation`            | A thread entre uma conexão e um contato. Tem um dono atual.                                                                                                                                                              |
| Mensagem                         | `Message`                 | Uma mensagem da conversa. Tem direção e autor.                                                                                                                                                                           |
| Anexo                            | `MessageAttachment`       | Um arquivo enviado com a mensagem, como a foto de um produto. O texto da mensagem é a legenda. No momento, só imagem (`image`).                                                                                          |
| Mensagem respondida              | `RepliedMessage`          | A mensagem anterior da conversa que uma mensagem responde. No WhatsApp, é a mensagem citada em cima da resposta. A mensagem guarda o vínculo com ela (`inReplyTo`) quando ela está na conversa.                         |
| Autor                            | `MessageAuthor`           | `contact`, `agent` ou `human`.                                                                                                                                                                                           |
| Dono da conversa                 | `ConversationOwner`       | Quem está no comando agora: um agente ou humano.                                                                                                                                                                         |
| Posse da conversa                | `ConversationOwnership`   | O período em que um dono está no comando da conversa, do início ao fim. A posse aberta é a do dono atual; as fechadas formam o histórico.                                                                                |
| Motivo da posse                  | `ConversationOwnershipReason` | Por que uma posse da conversa começou: o motivo do handoff ou da devolução. Fica gravado em toda posse e vai no `ConversationHandedOff`.                                                                                 |
| Leitura da conversa              | `ConversationRead`        | A hora em que um usuário leu a conversa pela última vez. A conversa está não lida para ele se nunca foi lida ou se chegou mensagem depois da leitura.                                                                    |
| Agente                           | `Agent`                   | Nome, modelo, instruções, skills, ferramentas e limites.                                                                                                                                                                 |
| Skill                            | `Skill`                   | Bloco de instrução nomeado e reutilizável, associado ao agente.                                                                                                                                                          |
| Ferramenta                       | `Tool`                    | Capacidade que o agente pode chamar. No MVP, sempre um webhook: nome (o nome da função que o modelo vê), descrição, parâmetros (JSON Schema), método, URL (URI Template) e, se precisar, uma credencial de cabeçalho.    |
| Método da ferramenta             | `ToolMethod`              | O método HTTP da chamada da ferramenta: `GET`, `POST`, `PUT`, `PATCH` ou `DELETE`.                                                                                                                                       |
| Ferramenta padrão                | `BuiltInTool`             | Ferramenta que todo agente tem (ex.: handoff).                                                                                                                                                                           |
| Chamada de ferramenta            | `ToolCall`                | Registro de uma chamada: argumentos, status, resposta, erro e duração.                                                                                                                                                   |
| Execução do agente               | `AgentRun`                | Um ciclo do agente sobre um lote de mensagens: chamadas ao modelo, ferramentas, resposta, custo.                                                                                                                         |
| Contexto do agente               | `AgentContext`            | O que o agente vê numa execução: as instruções com as skills e a conversa até o fim do lote, com as chamadas de ferramenta das execuções concluídas no meio.                                                             |
| Parte da resposta | `ReplyPart` | Uma das mensagens em que a resposta do agente é entregue: um texto curto ou uma foto com legenda. O modelo devolve a resposta já em partes, num formato estruturado (JSON): no máximo 4 textos e 3 fotos por resposta. |
| Janela de debounce               | `DebounceWindow`          | Tempo de espera para juntar mensagens seguidas do contato. No MVP, o tempo é um padrão fixo (8 s).                                                                                                                       |
| Handoff                          | `Handoff`                 | Troca do dono da conversa. No MVP, sempre do agente para humano.                                                                                                                                                         |
| Assumir (humano)                 | `HumanTakeover`           | Handoff para o humano: disparado porque o humano falou na conversa pelo número do negócio, ou porque ele assumiu a conversa pelo painel. Emite `ConversationTakenOver`, e não `ConversationHandedOff`.                                                                                 |
| Devolver                         | `Release`                 | O humano devolve a conversa ao agente.                                                                                                                                                                                   |
| Eco                              | `echo`                    | Mensagem do próprio número que volta pelo webhook e é a volta de uma mensagem enviada pelo sistema. É reconhecida e ignorada, sem `HumanTakeover`.                                                                       |
| Evento                           | `DomainEvent`             | Fato ocorrido no domínio (ex.: `ConversationHandedOff`).                                                                                                                                                                 |
| Ouvinte                          | `EventSubscription`       | Regra "quando ocorrer o evento X, execute a ação Y".                                                                                                                                                                     |
| Ação do ouvinte                  | `SubscriptionAction`      | `webhook` (externo) ou ação interna `send_channel_message`.                                                                                                                                                              |
| Ouvinte do sistema               | `system`                  | Ouvinte que vem cadastrado com o negócio, como o aviso de handoff. Pode ser editado e desligado, mas não apagado.                                                                                                        |
| Aviso de handoff                 | `handoffNotice`           | O ouvinte do sistema que envia por WhatsApp, ao número de notificação, o aviso de que uma conversa foi para humano, com o resumo.                                                                                        |
| Modelo de texto                  | `textTemplate`            | O texto da ação `send_channel_message`, com variáveis do evento entre chaves duplas, como `{{data.summary}}`.                                                                                                            |
| Lista negra                      | `ForbiddenTerm`           | Palavra ou frase que nunca pode sair numa mensagem automática.                                                                                                                                                           |
| Execução descartada              | `AgentRunDiscarded`       | Execução que não enviou, com motivo (por exemplo, `superseded_by_new_message`, `human_takeover` ou `max_iterations_reached`).                                                                                            |
| Trava de envio                   | `SendingGuard`            | Regra que limita os envios automáticos para proteger o número.                                                                                                                                                           |
| Configuração das travas de envio | `SendingGuardSettings`    | Os valores das travas de envio de uma conexão: pausa dos envios automáticos, limite de envios por dia e fuso usado para contar o dia.                                                                                    |
| Simulação de digitação           | `TypingSimulation`        | "Digitando…" + atraso proporcional ao tamanho da resposta. No MVP, os parâmetros são padrões fixos.                                                                                                                      |
| Gasto                            | `Usage`                   | Custo e tokens de chamadas ao modelo. Uma linha por chamada, com o custo em micro-dólares.                                                                                                                              |
| Limite de gasto                  | `SpendingLimit`           | Teto por conversa e por agente/dia, configurado no agente, em micro-dólares.                                                                                                                                             |
| Indicadores das conversas        | `ConversationInsights`    | Os números do atendimento numa janela: conversas, resolvidas pelo agente, handoffs, `HumanTakeover`, mensagens por hora ou dia e o que aguarda um humano. Mostrados na tela Início (veja a ADR 0036). |
| Resolvida pelo agente            | `resolvedByAgent`         | Conversa com mensagem do contato na janela que o agente respondeu, sem posse de humano começando na janela e sem humano no comando agora. A taxa do agente divide pelas conversas da janela menos as que o humano assumiu (`takenOver`), que não contam a favor nem contra o agente. |
| Aguardando humano                | `awaitingHuman`           | Conversa cujo dono atual é humano e cuja última mensagem é do contato: está esperando resposta. Não depende da janela. |
| Indicadores das execuções do agente | `AgentRunInsights`        | Como terminaram as execuções iniciadas numa janela: concluídas, descartadas (com os motivos) e com falha. |
| Indicadores de gasto             | `UsageInsights`           | Custo, tokens e conversas com gasto numa janela, e desde quando o gasto do negócio é registrado (`recordedSince`). |
| Envios de hoje                   | `sentToday`               | Envios automáticos da conexão desde a meia-noite, no fuso das travas de envio. |
| Janela                           | `TimeWindow`              | O intervalo de tempo em que os indicadores são contados: `from` inclusivo, `to` exclusivo. |
| Provedor de modelo               | `LlmProvider`             | Interface para chamar o modelo. OpenRouter é a primeira implementação.                                                                                                                                                   |
| Negócio                          | `Business`                | O comerciante que usa o agent-desk: dono de todos os dados (conexões, credenciais, agente, conversas). Cada negócio vê só os próprios dados (veja a ADR 0028).                                                           |
| Usuário                          | `User`                    | Uma pessoa que entra no painel com e-mail e senha. Pertence a um negócio só (veja a ADR 0029).                                                                                                                           |
| Token de acesso                  | `access_token`            | O JWT que o login grava num cookie e que identifica o usuário e o negócio em cada chamada à API de gestão.                                                                                                               |
| Operador                         | —                         | Quem administra a instalação: cria os negócios e os usuários pelas rotas de operação, com o token de administração.                                                                                                      |
| Token de administração           | `AdminToken`              | O segredo do operador, definido na instalação (variável `ADMIN_TOKEN`). Abre só as rotas de operação, não a gestão de um negócio.                                                                                        |
| Credencial                       | `Credential`              | O que dá acesso a um serviço externo (Evolution, OpenRouter): tipo, nome, configuração sem segredo e segredos guardados cifrados e nunca devolvidos. A conexão e o agente apontam para uma credencial (veja a ADR 0026). |
| Tipo de credencial               | `CredentialType`          | O serviço a que a credencial dá acesso. Define o formato da configuração e dos segredos.                                                                                                                                 |

## Valores enumerados

### Status da conexão (`ChannelConnectionStatus`)

- `connected`: o número está conectado e recebe e envia mensagens.
- `connecting`: o provedor está conectando (por exemplo, esperando o pareamento).
- `disconnected`: o número está desconectado.

### Tipo de credencial (`CredentialType`)

- `evolution`: acesso à Evolution. Configuração `{ baseUrl }`, segredos `{ apiKey }`.
- `openrouter`: acesso ao OpenRouter. Sem configuração, segredos `{ apiKey }`.
- `http_header`: um cabeçalho HTTP enviado nas chamadas de uma ferramenta. Configuração `{ headerName }`, segredos `{ headerValue }`.

### Tipos de entrada do canal (`ChannelInbound.kind`)

- `contact_message`: mensagem do contato, texto ou áudio.
- `own_message`: mensagem enviada pelo próprio número do negócio (o `fromMe`).
- `group`: mensagem de grupo.
- `call`: ligação.
- `status`: status/broadcast.
- `unsupported`: algo que o MVP não trata, com o motivo: `newsletter` para os Canais do WhatsApp, `unsupported_content` para conteúdo que o MVP não trata, como imagem, e `unsupported_event` para outros eventos do provedor.

### Direção da mensagem (`MessageDirection`)

- `inbound`: a mensagem chegou do contato.
- `outbound`: a mensagem saiu pelo número do negócio (do agente ou do humano).

A direção nasce junto com o autor: o contato é sempre `inbound`; o agente e o humano, sempre `outbound`.

### Status da mensagem (`MessageStatus`)

- `received`: a mensagem chegou do contato.
- `pending`: a mensagem de saída foi gravada e espera a entrega pela fila.
- `sent`: o provedor aceitou a mensagem e devolveu o id externo.
- `failed`: a entrega falhou depois de todas as tentativas.

### Autor da mensagem (`MessageAuthor`)

- `contact`: o contato.
- `agent`: o agente.
- `human`: o humano (dono ou atendente).

### Motivos de descarte da entrada do canal (`InboundDiscardReason`)

A entrada do canal que não é mensagem do contato nem do próprio número é descartada, com uma linha de log com o motivo:

- `group`: mensagem de grupo.
- `call`: ligação.
- `status`: status ou broadcast.
- `newsletter`: mensagem de um Canal do WhatsApp.
- `unsupported_content`: conteúdo que o MVP não trata (imagem, figurinha, vídeo, documento).
- `unsupported_event`: outro evento do provedor (por exemplo, mudança de estado da conexão).

### Motivo da posse (`ConversationOwnershipReason`)

- `conversation_started`: a primeira posse, aberta quando a conversa nasce.
- `release`: o humano devolveu a conversa ao agente (`Release`).
- `human_takeover`: o humano assumiu (`HumanTakeover`), falando pelo número do negócio ou pelo painel.
- `customer_asked_for_human`: o agente chamou `handoff_to_human` porque o cliente pediu uma pessoa.
- `agent_cannot_help`: o agente chamou `handoff_to_human` porque não sabe resolver.
- `max_iterations_reached`: o modelo ainda pedia ferramenta na última iteração permitida.
- `daily_limit_reached`: a conexão atingiu o limite de envios automáticos do dia.
- `agent_run_failed`: a execução do agente falhou (erro do provedor de modelo, resposta fora do formato, agente sem credencial). O cliente ficou sem resposta, e a falha costuma se repetir a cada mensagem.
- `spending_limit_reached`: o gasto da conversa ou do agente no dia atingiu o limite de gasto (`SpendingLimit`).
- `message_blocked`: a reescrita da resposta do agente ainda tinha termos da lista negra (`MessageBlocked`).

Todos, menos `conversation_started` e `release`, são motivos de handoff (`HandoffReason`).

### Status da execução (`AgentRunStatus`)

- `running`: a execução está rodando. No máximo uma por conversa.
- `completed`: o modelo respondeu e a resposta foi entregue ao contato. Na tela Início aparece como "Respostas enviadas": cada uma é uma resposta, que pode ter várias mensagens, e não um contato atendido.
- `failed`: a execução falhou (erro ou recusa do provedor de modelo, agente sem credencial) ou ficou presa por mais de 5 minutos.
- `discarded`: a execução terminou sem enviar a resposta (`AgentRunDiscarded`), com o motivo guardado.

### Motivos de descarte (`AgentRunDiscarded`)

- `superseded_by_new_message`: chegou mensagem nova do contato antes de a execução enviar.
- `human_takeover`: o humano assumiu a conversa.
- `sending_paused`: a pausa dos envios automáticos da conexão estava ligada.
- `daily_limit_reached`: a conexão já tinha atingido o limite de envios automáticos do dia.
- `max_iterations_reached`: o modelo ainda pedia ferramenta na última iteração permitida ao agente.
- `handoff_requested`: o modelo chamou `handoff_to_human`, e a conversa foi para humano sem resposta ao contato.
- `spending_limit_reached`: um limite de gasto foi atingido antes de uma chamada ao modelo, e a conversa foi para humano.
- `message_blocked`: a resposta ainda tinha termos da lista negra depois da reescrita, e a conversa foi para humano.

### Status da chamada de ferramenta (`ToolCallStatus`)

- `succeeded`: o sistema de fora respondeu com sucesso (status HTTP 2xx).
- `failed`: timeout, erro de rede ou status HTTP de erro. O erro fica guardado.

### Escopo de gasto (`scope` de `SpendingLimitReached`)

- `conversation`: limite por conversa.
- `agent_daily`: limite por agente por dia.

### Ações de ouvinte (`SubscriptionAction`)

- `webhook`: POST do evento para uma URL externa.
- `send_channel_message`: ação interna que envia uma mensagem pela conexão para um endereço configurável.

### Eventos do domínio (mínimo do MVP)

- `MessageReceived`
- `ConversationHandedOff`: o agente ou o sistema passou a conversa para humano (todo motivo de handoff, menos `human_takeover`), com motivo e resumo.
- `ConversationTakenOver`: o humano assumiu a conversa (`HumanTakeover`). O humano já está na conversa, por isso o aviso de handoff não escuta este evento.
- `SpendingLimitReached`
- `SendingLimitReached`
- `MessageBlocked`
- `AgentRunFailed`
