# 0029. Login com e-mail e senha e JWT em cookie

- **Status:** Aceita
- **Data:** 2026-11-30
- **Quem decidiu:** dono do projeto

## Contexto

A [ADR 0006](0006-admin-token-instead-of-login.md) protegia toda a API de gestão com um token único de administração. Com vários negócios na mesma instalação ([ADR 0028](0028-multi-tenant-by-business.md)), cada pessoa precisa entrar com o próprio acesso, e a API precisa saber de qual negócio ela é.

## Decisão

- **Módulos:** `businesses` (o negócio) e `users` (o usuário e o login). O guard da sessão fica em `shared/auth/`, porque todos os módulos o usam.
- **Sem cadastro aberto:** o operador da plataforma cria o negócio (`POST /businesses`) e o usuário (`POST /businesses/:businessId/users`) e entrega o e-mail e a senha à pessoa. Essas rotas de operação exigem o `ADMIN_TOKEN`, pelo `@AdminTokenAuth()`. O painel tem só a tela de login.
- **Usuário:** `name`, `email` (único na instalação, gravado sem espaços e em minúsculas) e a senha, com no mínimo 8 e no máximo 128 caracteres, sem exigir símbolo nem maiúscula (NIST 800-63B). A senha é guardada só como hash `argon2`. No login, um e-mail desconhecido também passa por uma verificação de hash, para que o tempo da resposta não diga quais e-mails existem.
- **Sessão:** `POST /auth/login` emite um JWT (`@nestjs/jwt`) com `{ sub: userId, businessId }`, assinado com o `JWT_SECRET` (no mínimo 32 caracteres) e válido por 7 dias. Ele vai no cookie `access_token`, com `HttpOnly`, `SameSite=Lax`, `Path=/` e `Secure` em produção. Com "Manter conectado neste navegador", o cookie dura 7 dias; sem isso, é um cookie de sessão do navegador. `POST /auth/logout` apaga o cookie, e `GET /auth/profile` mostra o usuário logado.
- **Guard global:** o `AuthGuard` (`APP_GUARD`) confere o JWT do cookie em toda rota e põe `{ userId, businessId }` na requisição. O `@Public()` (health, login, logout) e o `OWN_AUTH_KEY` (webhook e rotas de operação) deixam a rota passar. O `@CurrentBusiness()` entrega o negócio ao controller.
- **CSRF:** o painel chama `/api` no mesmo domínio ([ADR 0025](0025-web-panel-stack.md)), e o `SameSite=Lax` impede que outro site envie o cookie num `POST`. Por isso não há token CSRF.
- **Limite de tentativas:** o `@nestjs/throttler` permite 5 logins por minuto para o mesmo e-mail. O limite é por e-mail, e não por IP, porque o nginx do painel não repassa o IP do cliente: por IP, todos os logins dividiriam um contador só.
- **Painel:** a tela de login pede e-mail e senha, e o painel não guarda mais o token no `localStorage` nem no `sessionStorage`: o navegador envia o cookie sozinho. Um `401` volta para o login. Isso substitui, na [ADR 0025](0025-web-panel-stack.md), o item "Token de administração". No OpenAPI ([ADR 0021](0021-openapi-with-explicit-decorators.md)), as rotas de gestão passam a declarar o esquema `access-token` (cookie), e o `admin-token` fica só nas rotas de operação.
- **Divergência da documentação oficial:** a página de autenticação do Nest hoje ensina o `@nestjs/authentication`. O dono escolheu não usá-lo porque o pacote está na versão 0.1.8, antes da 1.0, lançada há dois meses.

## Alternativas consideradas

- **`@nestjs/authentication`:** é o caminho oficial atual, com sessão guardada no servidor (que dá para revogar) e hash com scrypt. Ficou de fora pela imaturidade do pacote. É a primeira opção a reavaliar quando ele chegar à 1.0.
- **Better Auth:** traz muita coisa pronta, mas cria tabelas fora das nossas convenções, e o plugin de organização é N:N, o contrário da ADR 0028.
- **Provedor externo (Clerk, Supabase Auth, Auth0):** é dependência e custo de terceiro, num projeto aberto.
- **Token curto mais token de renovação guardado no banco:** dá para revogar, mas pede tabela, rota de renovação e rotação. Fica para quando o cadastro abrir ao público.
- **Cadastro aberto, ou cadastro com código de convite:** o beta é fechado, e o operador manda o acesso direto para cada pessoa.

## Consequências

- O `ADMIN_TOKEN` deixa de abrir a gestão: protege só as rotas de operação. Uma automação de fora (n8n) que chamava a gestão perde o acesso até existir uma chave de API por negócio (roadmap).
- Um JWT vazado vale até expirar. Para derrubar todas as sessões, troque o `JWT_SECRET`. Um usuário removido continua entrando até o token expirar.
- A senha passa pelo operador. Até existir a troca de senha, a pessoa fica com a senha que recebeu.
- Rota nova é protegida por padrão. Rota pública precisa do `@Public()`, e rota de operação, do `@AdminTokenAuth()`.
