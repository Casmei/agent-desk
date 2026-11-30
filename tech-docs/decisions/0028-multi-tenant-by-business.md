# 0028. Vários negócios na mesma instalação

- **Status:** Aceita
- **Data:** 2026-11-30
- **Quem decidiu:** dono do projeto

## Contexto

A [ADR 0005](0005-single-install-no-multi-tenant.md) deixou o multi-tenant fora do MVP: uma instalação por comerciante. Com o M5 entregue, o dono quer abrir um beta para cerca de 30 comerciantes numa instalação só, e não montar 30 instalações. Antes do M6, o esquema tem 14 tabelas; cada marco que passa acrescenta tabelas que também precisariam da mudança.

## Decisão

- **Negócio (`Business`)** é o tenant: o dono dos dados. Fica no módulo `businesses`, com a tabela `businesses` (`id`, `name`).
- **O usuário pertence a um negócio só** (`users.business_id`). Ninguém troca de negócio dentro da sessão.
- **Todas as tabelas dos negócios têm `business_id`**, e todo repositório filtra por ele em cada consulta (`where business_id = ?`). O caso de uso recebe o `businessId` na entrada e o repassa; a entidade carrega o `businessId`.
- **FK composta** `(<pai>_id, business_id)` para `(id, business_id)` do pai, em toda referência entre tabelas dos negócios. O banco recusa uma linha que aponte para um pai de outro negócio. A exceção é `tool_calls.tool_id`, que fica com a FK simples porque é `on delete set null`, e uma FK composta zeraria o `business_id` junto.
- **De onde vem o negócio:**
  - Rotas de gestão: da sessão do usuário logado ([ADR 0029](0029-login-with-jwt-cookie.md)), pelo `@CurrentBusiness()`.
  - Webhook do conector: da conexão. É a única consulta sem o negócio (`ChannelConnectionPort.findForWebhook`), porque é a conexão que diz de qual negócio é a mensagem.
  - Filas: o job carrega o `businessId` (`CloseDebounceWindowJob`, `MessageDeliveryJob`, `ShowTypingJob`).
- **Unicidades por negócio:** o nome da skill e o nome da ferramenta passam a ser únicos dentro do negócio (`skills_business_id_name_key`, `tools_business_id_name_key`). O "um agente só" do MVP também passa a valer por negócio.
- **Os dados que existiam são apagados** pela migration `0022` (`TRUNCATE`), como na [ADR 0026](0026-centralized-credentials.md). Cada negócio recadastra os seus.
- **Migrations em duas etapas:** a `0023` cria as colunas e as unicidades `(id, business_id)`, e a `0024` cria as FKs compostas. Numa migration só, o drizzle-kit gera as FKs antes das unicidades que elas referenciam, e o Postgres recusa.

## Alternativas consideradas

- **`Account` (Conta) ou `Workspace` como nome:** "conta" já aparece no glossário com outro sentido (a conta do canal), e "workspace" é jargão de ferramenta, longe de como o comerciante fala.
- **Um usuário em vários negócios, com papel (padrão do Chatwoot):** pede tabela de vínculo e seletor de negócio, sem um caso real hoje. Passar para lá depois é mover a coluna para uma tabela de vínculo.
- **`business_id` só nas tabelas raiz, e as filhas herdam pela FK:** menos colunas, mas cada consulta de uma filha precisaria de join até a raiz, e esquecer o join vazaria dados sem erro.
- **RLS do Postgres:** a garantia mais forte, mas toda consulta (workers e webhook incluídos) teria de rodar numa transação com a variável do negócio. Dá para ligar depois, por cima da mesma coluna.
- **Migrar os dados para um negócio inicial:** pediria um caminho só para isso na criação de usuários. O histórico de produção era de horas.

## Consequências

- Tabela nova de um negócio nasce com `business_id`, a FK para `businesses` e, quando aponta para outra tabela de negócio, a FK composta.
- Repositório novo filtra por `business_id` em toda consulta. Uma consulta sem o negócio precisa de um motivo como o do webhook, e de um nome que o diga.
- Um teste de integração com dois negócios (`test/business-isolation.integration.spec.ts`) cobre o isolamento das rotas de gestão; rota nova de gestão entra nele.
- O deploy desta mudança apaga os dados de produção e exige o recadastro descrito em [`deploy.md`](../workflow/deploy.md).
