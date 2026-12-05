# Modelo de dados

Convenções do banco (PostgreSQL, acessado por Drizzle). Nomes seguem o [glossário](../documents/ubiquitous-language.md), em inglês.

## Convenções de tabela

| Item | Regra |
|---|---|
| Nome da tabela | `snake_case`, no plural (`conversations`, `agent_runs`). |
| Nome da coluna | `snake_case`, no singular. |
| Chave primária | Coluna `id`, `uuid` v7. |
| Datas | `created_at` e `updated_at`, `timestamptz`, em toda tabela. |
| Dinheiro e custo | Em micro-dólares, `bigint`. Nunca ponto flutuante. |
| Segredos | Colunas com sufixo `*_encrypted`. Nunca em texto puro e nunca em log. |
| Tokens emitidos pelo sistema | Colunas com sufixo `*_hash` (SHA-256). O token só aparece na resposta de criação. |
| Índices | Índice único: `<tabela>_<colunas>_key`. Índice comum: `<tabela>_<colunas>_idx`. Toda FK tem um índice que começa por ela (o Postgres não cria sozinho); um índice único que já começa pela coluna da FK serve. |
| Negócio | Toda tabela dos negócios tem `business_id` (FK para `businesses`), e todo repositório filtra por ele ([ADR 0028](decisions/0028-multi-tenant-by-business.md)). Uma referência para outra tabela de negócio é uma FK composta `(<pai>_id, business_id)` para a unicidade `(id, business_id)` do pai (`<tabela>_id_business_id_unique`), com o nome `<tabela>_<pai>_business_fk`. |
| Unicidade concorrente | Quando dois pedidos podem criar a mesma linha ao mesmo tempo (por exemplo, dois webhooks seguidos do mesmo contato), o repositório grava com `insert ... on conflict do nothing` sobre o índice único e, se a linha já existia, lê a existente. |

Tipos do Drizzle não saem da infraestrutura: o domínio vê entidades, não linhas.

## Extensões

| Extensão | Para quê |
|---|---|
| `unaccent` | A busca do inbox ignora acentos ("julia" acha "Júlia"). Vem no `contrib` da imagem oficial do Postgres; quem usa um Postgres gerenciado precisa tê-la disponível. Criada pela migration `0019`. |

## Tabelas

As tabelas dos negócios têm todas a coluna `business_id`, as FKs compostas e o índice `<tabela>_business_id_idx` descritos nas convenções. As FKs de uma linha para outra (por exemplo, `credential_id`) são compostas com o `business_id`, exceto `tool_calls.tool_id`.

### `businesses` (módulo `businesses`, M9.1)

O negócio (`Business`): o dono dos dados ([ADR 0028](decisions/0028-multi-tenant-by-business.md)). Criado pelo operador.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `name` | `text` | Nome do negócio, até 100 caracteres. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

### `users` (módulo `users`, M9.1)

O usuário (`User`), que entra no painel com e-mail e senha ([ADR 0029](decisions/0029-login-with-jwt-cookie.md)).

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). O negócio do usuário; um usuário pertence a um negócio só. |
| `name` | `text` | Nome do usuário, até 100 caracteres. |
| `email` | `text` | E-mail do login, sem espaços e em minúsculas. Único na instalação (`users_email_unique`). |
| `password_hash` | `text` | Hash `argon2` da senha. Nunca volta em resposta nem em log. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

### `channel_connections` (módulo `channels`, M1.1)

A conexão (`ChannelConnection`): o número ou a conta do negócio conectado por um conector. O formato dos dados do conector está na [ADR 0018](decisions/0018-connector-data-in-connection.md); o acesso ao provedor fica na credencial ([ADR 0026](decisions/0026-centralized-credentials.md)).

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `channel` | `text` | Canal: `whatsapp`. |
| `connector` | `text` | Conector: `evolution`. Só a `infrastructure` e a `interface` conhecem os valores. |
| `connector_settings` | `jsonb` | Configuração própria da conexão, sem segredos. Na Evolution: `{ instanceName }`. |
| `credential_id` | `uuid` | FK para `credentials`, `on delete restrict` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). A credencial do tipo que o conector usa. |
| `webhook_token_hash` | `text` | Hash SHA-256 (hex) do token do webhook da conexão. O token aparece só na resposta do registro. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `channel_connections_credential_id_idx`, para a FK da credencial.

### `credentials` (módulo `credentials`, ADR 0026)

A credencial (`Credential`): o que dá acesso a um serviço externo. O formato de `settings` e de `secrets` depende do tipo.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `type` | `text` | Tipo da credencial (`CredentialType`): `evolution` ou `openrouter`. |
| `name` | `text` | Nome dado pelo usuário, até 100 caracteres. |
| `settings` | `jsonb` | Configuração sem segredos. Na Evolution: `{ baseUrl }`. No OpenRouter: `{}`. |
| `secrets_encrypted` | `text` | JSON com os segredos, cifrado no formato `ad-v1-...` ([ADR 0016](decisions/0016-secret-encryption.md)). Na Evolution e no OpenRouter: `{ apiKey }`. Nunca volta em resposta nem em log. |
| `created_at`, `updated_at` | `timestamptz` | Datas. `updated_at` muda quando a credencial é trocada. |

Quem aponta para ela: `channel_connections.credential_id`, `agents.credential_id` e `tools.credential_id`, todas com `on delete restrict`. Remover uma credencial em uso responde `409`.

### `contacts` (módulo `conversations`, M1.4)

O contato (`Contact`): a pessoa do outro lado, num canal, dentro de uma conexão. Único por conexão e endereço.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `channel_connection_id` | `uuid` | FK para `channel_connections` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). |
| `address` | `text` | Endereço do contato no canal, opaco para o domínio. No WhatsApp, o LID (`...@lid`) ou o JID do telefone (`...@s.whatsapp.net`). |
| `channel_details` | `jsonb` | Dados do canal do contato (`ContactDetails`), discriminados por `channel`. No WhatsApp: `{ channel: 'whatsapp', profileName?, phone? }`. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `contacts_channel_connection_id_address_key` (único), que também cobre a FK e a busca pelo endereço.

### `conversations` (módulo `conversations`, M1.4)

A conversa (`Conversation`): a thread entre uma conexão e um contato. Única por conexão e contato.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `channel_connection_id` | `uuid` | FK para `channel_connections` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). |
| `contact_id` | `uuid` | FK para `contacts`. |
| `last_message_at` | `timestamptz` | Hora da mensagem mais nova da conversa, que ordena o inbox. Nasce com a hora da mensagem que abriu a conversa, e cada caso de uso que grava uma mensagem a avança, sem voltar no tempo quando um webhook chega atrasado. Desnormalizada de `messages` para paginar o inbox por índice. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `conversations_channel_connection_id_contact_id_key` (único), que também cobre a FK da conexão; `conversations_contact_id_idx`, para a FK do contato e a busca da conversa de um contato; e `conversations_business_id_last_message_at_id_idx` (`business_id, last_message_at desc, id desc`), para a ordem e o cursor da lista de conversas de um negócio.

O dono da conversa não fica aqui: fica na posse aberta em `conversation_owners` ([ADR 0023](decisions/0023-conversation-ownership-history.md)).

### `conversation_owners` (módulo `conversations`, M3.2)

A posse da conversa (`ConversationOwnership`): uma linha por período em que um dono esteve no comando. A posse aberta (`ended_at` nulo) é a do dono atual.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `conversation_id` | `uuid` | FK para `conversations`. |
| `owner_type` | `text` | Tipo do dono (`ConversationOwner`): `agent` ou `human`. |
| `agent_id` | `uuid`, anulável | FK para `agents` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). Preenchida se, e só se, `owner_type = 'agent'`. |
| `reason` | `text` | Por que a posse começou (`ConversationOwnershipReason`), veja o glossário. A migration 0028 preencheu as posses antigas pela ordem: a primeira, `conversation_started`; humano depois de agente, `human_takeover`; agente depois de humano, `release`. |
| `summary` | `text`, anulável | O resumo que o agente deixou para o humano ao chamar `handoff_to_human`. Nulo nos outros motivos. |
| `started_at` | `timestamptz` | Início da posse. |
| `ended_at` | `timestamptz`, anulável | Fim da posse. Nulo enquanto for o dono atual. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `conversation_owners_conversation_id_key` (único parcial, `where ended_at is null`), que garante uma posse aberta por conversa; `conversation_owners_conversation_id_idx`, para a FK e o histórico da conversa; e `conversation_owners_agent_id_idx`, para a FK do agente. Restrição: `conversation_owners_owner_type_agent_id_check`, que amarra `agent_id` ao tipo `agent`.

### `messages` (módulo `conversations`, M1.4)

A mensagem (`Message`) de uma conversa. Única por conexão e id externo.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `channel_connection_id` | `uuid` | FK para `channel_connections` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). Faz parte da unicidade do id externo. |
| `conversation_id` | `uuid` | FK para `conversations`. |
| `external_id` | `text`, anulável | Id da mensagem no provedor (na Evolution, o `key.id`). Numa mensagem de saída, fica nulo até o envio. |
| `direction` | `text` | `inbound` ou `outbound` (`MessageDirection`), coerente com o autor. |
| `author` | `text` | `contact`, `agent` ou `human` (`MessageAuthor`). |
| `status` | `text` | `received`, `pending`, `sent` ou `failed` (`MessageStatus`). Padrão `received`. |
| `content` | `text` | O texto que foi escrito. No áudio, o texto fixo `[mensagem em áudio]`. |
| `in_reply_to_message_id` | `uuid`, anulável | A mensagem respondida (`RepliedMessage`), da mesma conversa. FK composta (`in_reply_to_message_id, business_id`) para `messages`. Nula quando a mensagem não responde outra ou quando a respondida não está na conversa ([ADR 0034](decisions/0034-replied-message.md)). |
| `sent_at` | `timestamptz` | Hora do envio no canal (na Evolution, o `messageTimestamp`); numa mensagem de saída, a hora em que ela foi criada para envio. Dá a ordem da conversa. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `messages_channel_connection_id_external_id_key` (único), que garante a idempotência e cobre a FK da conexão, e `messages_conversation_id_sent_at_id_idx` (`conversation_id, sent_at desc, id desc`), para a FK da conversa, a leitura das mensagens de uma conversa e o cursor da thread do inbox, e `messages_in_reply_to_message_id_idx`, para a FK da mensagem respondida. A restrição única `messages_id_business_id_unique` (`id, business_id`) é o alvo da FK composta dos anexos. `messages_business_id_sent_at_idx` (`business_id, sent_at`), para os indicadores do negócio numa janela (ADR 0036).

### `attachments` (módulo `conversations`, [ADR 0031](decisions/0031-message-attachments.md))

O anexo (`MessageAttachment`) de uma mensagem: o arquivo enviado com ela. O texto da mensagem (`messages.content`) é a legenda.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `message_id` | `uuid` | FK composta (`message_id, business_id`) para `messages`, `on delete cascade`. |
| `file_type` | `text` | O tipo do arquivo (`AttachmentFileType`). Por enquanto, só `image`. |
| `external_url` | `text` | A URL de onde o arquivo foi enviado. Pode expirar (URL assinada). |
| `storage_key` | `text` | A chave da cópia do arquivo no storage S3 (`<business_id>/<uuid>`), [ADR 0033](decisions/0033-attachment-storage.md). Nula quando a cópia falhou, e nos anexos anteriores à cópia: o painel usa o `external_url`. |
| `meta` | `jsonb` | Dados próprios de cada mídia. Vazio (`{}`) por enquanto. |
| `created_at` | `timestamptz` | Data. |

Índices: `attachments_business_id_idx` e `attachments_message_id_idx`, para as duas FKs e a leitura dos anexos de uma mensagem.

### `conversation_reads` (módulo `conversations`)

A leitura da conversa (`ConversationRead`): a hora em que um usuário leu a conversa pela última vez. Uma linha por usuário e conversa.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado na gravação. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `conversation_id` | `uuid` | FK para `conversations`. |
| `user_id` | `uuid` | FK para `users` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). Quem leu. |
| `read_at` | `timestamptz` | Hora da última leitura. A conversa está não lida para o usuário quando `conversations.last_message_at` é maior. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `conversation_reads_conversation_id_user_id_key` (único), que garante uma leitura por usuário e conversa, cobre a FK da conversa e a consulta de não lidas da lista; `conversation_reads_user_id_idx`, para a FK do usuário; e `conversation_reads_business_id_idx`, para a FK do negócio.

### `sending_guard_settings` (módulo `sending-guards`, M2.1)

A configuração das travas de envio (`SendingGuardSettings`) de uma conexão. Única por conexão. Sem linha, valem os padrões documentados em [`sending-guards.md`](../documents/contexts/sending-guards.md); a linha nasce na primeira atualização.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `channel_connection_id` | `uuid` | FK para `channel_connections` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). |
| `automatic_sending_paused` | `boolean` | Pausa dos envios automáticos ligada ou desligada. |
| `daily_limit` | `integer` | Máximo de envios automáticos por dia, a partir de 1. |
| `time_zone` | `text` | Fuso IANA usado para contar o dia (ex.: `America/Sao_Paulo`). |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `sending_guard_settings_channel_connection_id_key` (único), que cobre a FK e garante uma linha por conexão (a gravação usa `insert ... on conflict do update`).

### `agents` (módulo `agent`, M3.2)

O agente (`Agent`). No MVP, no máximo uma linha; a regra fica no caso de uso `CreateAgent`, não no banco, para não travar vários agentes (roadmap).

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `name` | `text` | Nome do agente. |
| `model` | `text` | Id do modelo no OpenRouter (ex.: `openai/gpt-4o-mini`). |
| `instructions` | `text` | Instruções-base do agente. As skills ficam em tabela própria (M3.3). |
| `history_message_count` | `integer` | Quantas mensagens da conversa entram no contexto (N). Padrão 20. |
| `max_iterations` | `integer` | Máximo de iterações por execução. Padrão 5. |
| `max_interruptions` | `integer` | Máximo de interrupções seguidas por conversa. Padrão 3. |
| `takes_new_conversations` | `boolean` | Se o agente assume as conversas novas. Padrão `true`. |
| `credential_id` | `uuid`, anulável | FK para `credentials`, `on delete restrict` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). A credencial `openrouter` do agente. Nula até o usuário ligar uma; sem ela, a execução falha. |
| `spending_limit_per_conversation_micro_usd` | `bigint`, anulável | Limite de gasto (`SpendingLimit`) por conversa, em micro-dólares (M7.2). Nulo: sem limite. |
| `spending_limit_per_day_micro_usd` | `bigint`, anulável | Limite de gasto do agente por dia, em micro-dólares, contado no fuso das travas de envio da conexão (M7.3). Nulo: sem limite. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `agents_credential_id_idx`, para a FK da credencial.

### `skills` (módulo `agent`, M3.3)

A skill (`Skill`): bloco de instrução nomeado e reutilizável. Não pertence a um agente: a associação fica numa tabela à parte, para a mesma skill servir a vários agentes.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `name` | `text` | Nome da skill, até 100 caracteres. Vira o título da seção nas instruções do agente. |
| `instructions` | `text` | O bloco de instrução, até 20 mil caracteres. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `skills_business_id_name_key` (único). Um nome repetido no mesmo negócio é recusado com 409.

### `agent_skills` (módulo `agent`, M3.3)

A associação entre agente e skill (n:n). Uma linha por skill associada a um agente.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no repositório: a associação não tem entidade de domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `agent_id` | `uuid` | FK para `agents`, `on delete cascade`. |
| `skill_id` | `uuid` | FK para `skills`, `on delete cascade`: remover a skill remove as associações. |
| `created_at`, `updated_at` | `timestamptz` | Datas. `created_at` dá a ordem das skills nas instruções do agente. |

Índices: `agent_skills_agent_id_skill_id_key` (único), que torna a associação idempotente e cobre a FK do agente, e `agent_skills_skill_id_idx`, para a FK da skill.

### `agent_runs` (módulo `agent`, M3.4)

A execução do agente (`AgentRun`): um ciclo do agente sobre um lote de mensagens do contato. Nasce quando a janela de debounce fecha (ver [`design/debounce-window.md`](design/debounce-window.md)).

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `conversation_id` | `uuid` | FK para `conversations` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). |
| `agent_id` | `uuid` | FK para `agents`. |
| `status` | `text` | Estado da execução (`AgentRunStatus`): `running`, `completed`, `failed` ou `discarded`. |
| `batch_until` | `timestamptz` | `sent_at` da última mensagem do contato do lote. O lote da próxima execução começa depois dele. |
| `started_at` | `timestamptz` | Início da execução. |
| `finished_at` | `timestamptz`, anulável | Fim da execução. Nulo enquanto ela roda. |
| `discard_reason` | `text`, anulável | Motivo do descarte (`AgentRunDiscarded`), da lista do glossário (por exemplo `human_takeover`, `spending_limit_reached` ou `message_blocked`). Preenchido se, e só se, `status = 'discarded'`. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `agent_runs_conversation_id_key` (único parcial, `where status = 'running'`), que garante uma execução rodando por conversa; `agent_runs_conversation_id_idx` (`conversation_id`, `started_at`), para a FK e a busca da última execução; e `agent_runs_agent_id_idx`, para a FK do agente. Restrição: `agent_runs_status_discard_reason_check`, que amarra o motivo ao status `discarded`. `agent_runs_business_id_started_at_idx` (`business_id, started_at`), para os indicadores das execuções numa janela (ADR 0036).

### `tools` (módulo `tools`, M4.1)

A ferramenta (`Tool`) por webhook.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `name` | `text` | Nome da função que o modelo vê (`^[a-zA-Z0-9_-]{1,64}$`). `handoff_to_human` é reservado. |
| `description` | `text` | O que a ferramenta faz, para o modelo, até 1024 caracteres. |
| `parameters` | `jsonb` | JSON Schema dos argumentos. |
| `method` | `text` | Método HTTP (`ToolMethod`): `GET`, `POST`, `PUT`, `PATCH` ou `DELETE`. |
| `url` | `text` | URL da chamada, como URI Template (RFC 6570). |
| `credential_id` | `uuid`, anulável | FK para `credentials`, `on delete restrict` (exceção entre módulos, ver [`code/layers.md`](code/layers.md)). A credencial `http_header` enviada nas chamadas. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `tools_business_id_name_key` (único; um nome repetido no mesmo negócio é recusado com 409) e `tools_credential_id_idx`, para a FK da credencial.

### `agent_tools` (módulo `agent`, M4.2)

A associação entre agente e ferramenta (n:n), no mesmo formato de `agent_skills`.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no repositório: a associação não tem entidade de domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `agent_id` | `uuid` | FK para `agents`, `on delete cascade`. |
| `tool_id` | `uuid` | FK para `tools`, `on delete cascade` (exceção entre módulos): remover a ferramenta remove as associações. |
| `created_at`, `updated_at` | `timestamptz` | Datas. `created_at` dá a ordem das ferramentas no pedido ao modelo. |

Índices: `agent_tools_agent_id_tool_id_key` (único), que torna a associação idempotente e cobre a FK do agente, e `agent_tools_tool_id_idx`, para a FK da ferramenta.

### `tool_calls` (módulo `tools`, M4.3)

A chamada de ferramenta (`ToolCall`): uma linha por chamada feita durante uma execução.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `agent_run_id` | `uuid` | FK para `agent_runs`, `on delete cascade` (exceção entre módulos). |
| `tool_id` | `uuid`, anulável | FK para `tools`, `on delete set null`: o histórico sobrevive à remoção da ferramenta. |
| `tool_name` | `text` | Nome da ferramenta no momento da chamada. |
| `arguments` | `jsonb` | Argumentos que o modelo preencheu. |
| `status` | `text` | `succeeded` ou `failed` (`ToolCallStatus`). |
| `response` | `text`, anulável | Corpo da resposta, quando houve resposta (também num erro HTTP). |
| `error` | `text`, anulável | O erro (`HTTP 503`, `timed out after 10000 ms`, `network error: ...`). Preenchido se, e só se, `status = 'failed'`. |
| `duration_ms` | `integer` | Duração da chamada. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `tool_calls_agent_run_id_idx` e `tool_calls_tool_id_idx`, para as FKs. Restrição: `tool_calls_status_error_check`, que amarra o erro ao status `failed`.

### `usages` (módulo `usage`, M7.1)

O gasto (`Usage`): uma linha por chamada ao modelo, gravada logo depois da chamada, inclusive nas execuções descartadas ([ADR 0035](decisions/0035-spending-and-content-guardrails.md)).

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `agent_run_id` | `uuid` | FK para `agent_runs`, `on delete cascade` (exceção entre módulos). |
| `conversation_id` | `uuid` | FK para `conversations` (exceção entre módulos). Soma o gasto da conversa. |
| `agent_id` | `uuid` | FK para `agents` (exceção entre módulos). Soma o gasto do agente no dia. |
| `model` | `text` | O modelo que respondeu, como o provedor informa (pode trazer a versão, como `openai/gpt-4o-mini-2024-07-18`). |
| `prompt_tokens` | `integer` | Tokens de entrada. |
| `completion_tokens` | `integer` | Tokens de saída. |
| `cost_micro_usd` | `bigint` | Custo em micro-dólares. Zero quando o provedor não informa. |
| `created_at`, `updated_at` | `timestamptz` | Datas. `created_at` define o dia do gasto. |

Índices: `usages_agent_run_id_idx` e `usages_conversation_id_idx`, para as FKs e a soma da conversa, e `usages_agent_id_created_at_idx`, para a FK do agente e a soma do dia. `usages_business_id_created_at_idx` (`business_id, created_at`), para os indicadores de gasto numa janela (ADR 0036).

### `forbidden_terms` (módulo `content-guard`, M7.5)

A lista negra (`ForbiddenTerm`): palavras e frases que nunca saem numa mensagem automática.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `term` | `text` | A palavra ou a frase, como o usuário escreveu, até 200 caracteres, com pelo menos uma letra ou dígito. A comparação ignora maiúsculas, acentos e pontuação e é feita por palavra inteira. |
| `reason` | `text`, anulável | Motivo opcional, até 500 caracteres. |
| `created_at`, `updated_at` | `timestamptz` | Datas. `created_at` dá a ordem da lista. |

### `event_subscriptions` (módulo `events`, M6.1)

O ouvinte (`EventSubscription`): "quando ocorrer o evento X, execute a ação Y" ([ADR 0032](decisions/0032-events-published-through-shared-port.md)).

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `id` | `uuid` | uuid v7, gerado no domínio. |
| `business_id` | `uuid` | FK para `businesses`: o negócio dono da linha. |
| `event_type` | `text` | O evento (`DomainEvent`), por exemplo `ConversationHandedOff`. Não muda depois de criado. |
| `action` | `text` | A ação (`SubscriptionAction`): `webhook` ou `send_channel_message`. Não muda depois de criada. |
| `settings` | `jsonb` | O que a ação precisa, com o próprio `action` dentro. `webhook`: `{ url, credentialId }`, com a credencial `http_header` enviada como cabeçalho, ou nula. `send_channel_message`: `{ address, textTemplate }`, com o número só em dígitos, ou nulo até ser cadastrado. Fica em `jsonb` para nenhuma coluna ser nula só por causa da ação. |
| `system` | `boolean` | Ouvinte do sistema: vem com o negócio (o aviso de handoff), pode ser editado e desligado, mas não apagado. |
| `enabled` | `boolean` | Ouvinte ligado ou desligado. |
| `created_at`, `updated_at` | `timestamptz` | Datas. |

Índices: `event_subscriptions_business_id_event_type_idx`, para achar os ouvintes de um evento no negócio, e `event_subscriptions_business_id_system_key` (único parcial, `where system`), que garante um só ouvinte do sistema por negócio.

A migration 0030 moveu `url` e `credential_id` para `settings` e criou o aviso de handoff de cada negócio que já existia; a 0031 apagou as duas colunas. A credencial do webhook fica sem FK: apagar uma credencial em uso deixa o webhook sem o cabeçalho.
