# Contexto: Credenciais (`credentials`)

## Propósito do contexto

Guarda, num lugar só, o que dá acesso aos serviços externos do comerciante: a Evolution, o OpenRouter e, no futuro, as ferramentas e os plugins. Quem usa o serviço (a conexão, o agente) aponta para uma credencial em vez de guardar o próprio segredo. A decisão está na [ADR 0026](../../tech-docs/decisions/0026-centralized-credentials.md).

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    Credential["Credential"]
    ChannelConnection["ChannelConnection"]:::external
    Agent["Agent"]:::external

    ChannelConnection -.->|usa| Credential
    Agent -.->|usa| Credential

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

Entidades tracejadas pertencem a outro contexto ([canais](channels.md) e [agente](agent.md)).

## Entidades e regras

- **`Credential`**: tipo, nome, configuração (`settings`, sem segredo) e segredos (`secrets`). Os segredos são guardados cifrados e nunca voltam em resposta nem em log.
- **`CredentialType`**: o tipo da credencial, que diz o formato de `settings` e `secrets`:
  - `evolution`: `settings: { baseUrl }`, `secrets: { apiKey }`.
  - `openrouter`: `settings: {}`, `secrets: { apiKey }`.

Regras:

- **Cadastro por tipo:** cada tipo tem a própria rota e o próprio corpo: `POST /credentials/evolution` (`{ name, baseUrl, apiKey }`) e `POST /credentials/openrouter` (`{ name, apiKey }`).
- **Troca:** `PUT /credentials/<tipo>/:credentialId` troca o nome, a configuração e os segredos, com o mesmo corpo do cadastro. O tipo não muda: trocar uma credencial pela rota de outro tipo responde `404`.
- **Listagem:** `GET /credentials` mostra tipo, nome e configuração, nunca os segredos.
- **Remoção:** `DELETE /credentials/:credentialId`. Uma credencial em uso por uma conexão ou um agente não é removida (`409`).
- **Uso por outro contexto:** o dono informa o id da credencial e o tipo que espera. Uma credencial de outro tipo vale como não encontrada: a conexão da Evolution só aceita credencial `evolution`, e o agente só aceita `openrouter`.
- A mesma credencial pode servir a vários donos (por exemplo, duas conexões no mesmo servidor da Evolution).

## Eventos que emite / consome

- **Emite:** nenhum.
- **Consome:** nenhum. Os outros contextos leem a credencial quando precisam falar com o serviço.
