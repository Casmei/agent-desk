# 0023. O dono da conversa fica numa tabela de posse com histórico

- **Status:** Aceita
- **Data:** 2026-11-28
- **Quem decidiu:** dono do projeto

## Contexto

No M3.2, a conversa nova passa a nascer com o agente (REQ-CV-02). Até então, o dono ficava numa coluna `conversations.owner_type`, sem dizer *qual* agente. O roadmap prevê vários agentes e vários atendentes humanos, cada um com login, e o M5 vai trocar o dono a cada `HumanTakeover` e `Release`.

O dono é um só por vez: é o estado "quem está no comando agora". O Chatwoot guarda esse estado em colunas da conversa (`assignee_id` para o humano e `assignee_agent_bot_id` para o bot), separado dos participantes (`conversation_participants`, n:n), que são outro conceito.

## Decisão

- O dono da conversa fica na tabela `conversation_owners`, com uma linha por **posse** (`ConversationOwnership`): `owner_type`, `agent_id` (só quando o dono é `agent`), `started_at` e `ended_at`.
- A posse aberta (`ended_at` nulo) é o dono atual. Um índice único parcial garante no máximo uma posse aberta por conversa, e um `CHECK` garante que `agent_id` existe se, e só se, o dono for `agent`.
- A coluna `conversations.owner_type` sai. Uma migration de dados abre uma posse `human` para cada conversa existente, com `started_at` igual à criação da conversa.
- A `Conversation` carrega a posse atual (`ownership`). Criar a conversa e abrir a primeira posse acontecem na mesma transação, no `ConversationRepository`.
- Quem decide o primeiro dono é o `channels`: ele pergunta ao `agent` (`FindAgentForNewConversations`) e repassa o dono ao `RecordInboundMessage`. A configuração fica no agente (`takesNewConversations`, padrão `true`). Assim, o `conversations` não depende do `agent`, e não se forma um ciclo quando o `agent` passar a ler as conversas (M3.5).

## Alternativas consideradas

- **Colunas por tipo em `conversations`** (`owner_type`, `owner_agent_id` e, no futuro, `owner_user_id`), como o Chatwoot: mais simples de ler, mas sem histórico, e com os nulos dependentes do tipo direto na conversa.
- **Tabela n:n entre conversa e donos:** o dono é um só por vez; o n:n serve para participantes, que é outro conceito e fica para o roadmap.
- **Uma entidade única de "quem atende"** (agentes e usuários numa tabela só): genérica demais antes de existirem usuários.
- **Configuração do dono inicial em `conversations`:** manteria a regra inteira no contexto, mas criaria um ciclo `conversations` → `agent` → `conversations` e uma tabela de linha única.

## Consequências

- O histórico de quem atendeu cada conversa, e quando, fica de graça para analytics.
- O `HumanTakeover` e o `Release` (M5) fecham a posse aberta e abrem outra, na mesma transação.
- Vários atendentes humanos entram como uma coluna `user_id`, com a mesma regra do `CHECK`.
- Ler o dono atual exige um join com a posse aberta.
- O nulo dependente do tipo (`agent_id`) continua existindo, mas o banco impede o estado inválido.
