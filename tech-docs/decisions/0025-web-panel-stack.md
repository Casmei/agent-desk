# 0025. Pilha do painel web e SDK gerado pelo Orval

- **Status:** Aceita
- **Data:** 2026-11-29
- **Quem decidiu:** dono do projeto

## Contexto

O painel web (`apps/web`) começa por fora do MVP, a partir do design em `agent-desk.pen`: primeiro o login com o token de administração e a tela Configurações › WhatsApp. O app só tinha Vite, React e Vitest. Faltavam estilo, componentes, rotas, busca de dados e um jeito de chamar a API sem reescrever à mão os tipos que o OpenAPI já descreve ([ADR 0021](0021-openapi-with-explicit-decorators.md)).

## Decisão

- **Componentes:** [shadcn/ui](https://ui.shadcn.com) com base Radix e preset Nova, sobre Tailwind CSS v4. As cores, fontes (Inter e JetBrains Mono) e raios do design ficam nas variáveis de `src/index.css`. Os arquivos de `src/components/ui/` são do shadcn e só mudam quando o compilador exige.
- **Rotas:** [TanStack Router](https://tanstack.com/router) com rotas por arquivo em `src/routes/`, geradas pelo plugin do Vite em `src/routeTree.gen.ts`.
- **Dados do servidor:** [TanStack Query](https://tanstack.com/query).
- **SDK:** [Orval](https://orval.dev) gera hooks do TanStack Query e os tipos em `src/api/generated/` a partir de `apps/web/openapi.json`. Os dois ficam no repositório, para o diff do PR mostrar o que mudou no contrato. Todas as chamadas passam por `src/api/http-client.ts`, que prefixa `/api` (ou `VITE_API_URL`), envia o `x-admin-token` e lança `ApiError` com o status quando a API recusa.
- **Token de administração:** guardado no `localStorage` quando o dono marca "Manter conectado neste navegador" e no `sessionStorage` quando não marca. Um 401 apaga o token e volta para o login.
- **Mobile:** toda tela funciona a partir de 390 px. O cabeçalho vira um menu lateral (`Sheet`) abaixo de `md`, e as seções empilham título e campos.

## Alternativas consideradas

- **openapi-typescript + openapi-fetch:** gera só tipos e menos código, mas sem hooks prontos. O dono preferiu os hooks do Orval.
- **Hey API:** meio-termo entre os dois, também com bastante código gerado.
- **React Router:** mais conhecido, mas sem rotas tipadas de ponta a ponta como o TanStack Router.
- **Chamadas com `fetch` e `useEffect`:** menos dependências, mas cache, carregamento e erro escritos à mão em cada tela.

## Consequências

- Rota ou DTO novo na API pede regenerar o SDK: com a API rodando, `pnpm --filter @agent-desk/web api:fetch-spec` (use `API_URL` se ela não estiver na porta 3000) e depois `pnpm --filter @agent-desk/web api:generate`.
- O painel sempre chama `/api` no próprio domínio, então a API não precisa de CORS. Em desenvolvimento, o Vite encaminha `/api` para a API (`API_URL`, padrão `http://localhost:3000`). Em produção, quem faz isso é o nginx da imagem do painel (`API_UPSTREAM`); veja o [deploy](../workflow/deploy.md#5-painel-web).
- Tela nova entra no cabeçalho (`src/components/app-header.tsx`) e, se for de configuração, na navegação de `src/settings/settings-nav.tsx`. Os itens do design que ainda não têm tela ficam de fora.
- Ação do design sem rota na API aparece desabilitada, com a dica "Em breve". Hoje: editar a conexão, gerar novo token do webhook e desconectar o número.
