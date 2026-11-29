# 0026. Credenciais centralizadas

- **Status:** Aceita
- **Data:** 2026-11-29
- **Quem decidiu:** dono do projeto

## Contexto

Os segredos do comerciante estavam espalhados pelos donos: `channel_connections.connector_secrets_encrypted` (chave da Evolution) e `llm_provider_keys.api_key_encrypted` (chave do OpenRouter). O M4 traria um terceiro lugar, os cabeçalhos das ferramentas. A [ADR 0016](0016-secret-encryption.md) rejeitou uma tabela central `secrets` porque "segredo" não era entidade do glossário; a [credencial](../../documents/ubiquitous-language.md) passa a ser.

## Decisão

- **Módulo `credentials`**, com contexto próprio ([`documents/contexts/credentials.md`](../../documents/contexts/credentials.md)). Os outros módulos usam a credencial só pela `application` dele, pelo caso de uso `FindCredential`.
- **Entidade `Credential`:** `type`, `name`, `settings` (`jsonb`, sem segredo) e `secrets` (JSON cifrado em `secrets_encrypted`, no formato da ADR 0016). A credencial guarda tudo o que dá acesso ao serviço, não só o segredo.
- **Tipos (`CredentialType`):** `evolution` (`settings: { baseUrl }`, `secrets: { apiKey }`) e `openrouter` (`settings: {}`, `secrets: { apiKey }`). Cada tipo novo entra no glossário.
- **Quem diz o tipo é o adaptador:** o `ChannelConnector` e o `LlmProvider` declaram o `credentialType` que usam. O `FindCredential` devolve `null` quando a credencial não existe ou é de outro tipo.
- **Referência:** cada dono tem uma coluna `credential_id` com FK `on delete restrict`. `channel_connections.credential_id` é obrigatória. `agents.credential_id` é anulável: sem credencial, a execução falha com `LlmCredentialMissingError`.
- **`llm_provider_keys` e `LlmProviderKey` deixam de existir.** O tipo da credencial do agente diz qual provedor de modelo chamar.
- **API:** `POST /credentials/<tipo>` e `PUT /credentials/<tipo>/:credentialId`, uma rota e um DTO por tipo; `GET /credentials`, sem os segredos; `DELETE /credentials/:credentialId`, com `409` se estiver em uso. A troca também é por tipo para o `ValidationPipe` validar o corpo do jeito que vem, sem validação à mão. O registro da conexão recebe `{ credentialId, instanceName }`, e o agente recebe `credentialId` ao ser criado ou atualizado. Os donos nunca recebem segredo.
- **Migração sem dados:** a migration apaga as conexões, o histórico ligado a elas (contatos, conversas, mensagens, posses, execuções e travas de envio) e a chave do OpenRouter. Depois do deploy, o dono recadastra as credenciais, a conexão (com o webhook novo na Evolution) e liga a credencial ao agente.

Esta ADR substitui, na [ADR 0018](0018-connector-data-in-connection.md), a guarda dos segredos e do `baseUrl` na conexão: `connector_settings` passa a guardar só o que é da conexão (na Evolution, `instanceName`). Na ADR 0016, revê a alternativa rejeitada da tabela central; a cifra continua a mesma.

## Alternativas consideradas

- **Credencial em `settings` ou em `shared/`:** mistura contextos ou põe regra de negócio onde ela não mora.
- **Credencial só com o segredo:** muda menos, mas separa o acesso ao serviço em dois lugares.
- **Credencial apontando para o dono, ou tabela de vínculo:** associação polimórfica, sem FK real.
- **Uma credencial por tipo, buscada pela execução:** impede duas credenciais do mesmo tipo.
- **Segredo inline no dono, criando a credencial por baixo:** dois caminhos para a mesma coisa.
- **Uma rota com corpo discriminado por `type`, ou um `PUT /credentials/:id` validado pelo tipo guardado:** pedem validação de união ou validação à mão, que o class-validator não faz sozinho.
- **Migrar os dados (SQL ou script):** preservaria o histórico, mas o dono preferiu recomeçar com o esquema limpo.

## Consequências

- Um tipo de credencial novo é uma rota de criação, uma de troca, um DTO e um valor no glossário, sem migration.
- Cada dono novo (ferramenta no M4) ganha uma coluna `credential_id` e uma migration.
- Quem consome a credencial interpreta `settings` e `secrets` pelo tipo, no adaptador (o conector, o provedor de modelo).
- O deploy desta mudança apaga o histórico de produção e exige o recadastro descrito acima.
- O painel web ainda usa o contrato antigo do registro da conexão e precisa ser ajustado num PR próprio.
