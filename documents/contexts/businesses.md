# Contexto: Negócios (`businesses`)

## Propósito do contexto

Separa os dados de cada comerciante numa instalação só. O negócio é o dono de tudo o que um comerciante cadastra e recebe: credenciais, conexões, agente, skills, ferramentas, conversas e mensagens. A decisão está na [ADR 0028](../../tech-docs/decisions/0028-multi-tenant-by-business.md).

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    Business["Business"]
    User["User"]:::external
    Owned["Credential, ChannelConnection, Agent, Skill, Tool, Conversation…"]:::external

    User -->|pertence a| Business
    Owned -->|pertence a| Business

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

Entidades tracejadas pertencem a outros contextos ([usuários](users.md) e os demais).

## Entidades e regras

- **`Business`**: nome. Criado pelo operador, com o token de administração: `POST /businesses` (`{ name }`).

Regras:

- **Cada negócio vê só os próprios dados.** Toda rota de gestão usa o negócio do usuário logado; um recurso de outro negócio responde `404`, como um que não existe.
- **Uma linha nunca aponta para uma linha de outro negócio.** A conexão só usa credencial do próprio negócio, o agente só associa skills e ferramentas do próprio negócio, e assim por diante.
- **A mensagem que chega pelo webhook vai para o negócio da conexão** que a recebeu.
- **Nomes únicos por negócio:** dois negócios podem ter uma skill ou uma ferramenta com o mesmo nome. O "um agente só" do MVP vale por negócio.

## Eventos que emite / consome

- **Emite:** nenhum.
- **Consome:** nenhum.
