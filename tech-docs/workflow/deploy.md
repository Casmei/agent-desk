# Deploy no Coolify

A API roda como uma aplicação do [Coolify](https://coolify.io/docs/applications/build-packs/dockerfile) construída pelo `apps/api/Dockerfile`, com Postgres e Redis como recursos do próprio Coolify. Uma instalação atende um único negócio ([ADR 0005](../decisions/0005-single-install-no-multi-tenant.md)).

## 1. Banco e Redis

No projeto do Coolify, crie dois recursos em **New Resource → Databases**:

- **PostgreSQL 18.** Anote a URL interna (`postgres://…@<serviço>:5432/<banco>`).
- **Redis 8.** Anote a URL interna (`redis://…@<serviço>:6379`).

Não publique as portas deles na internet. A API fala com eles pela rede interna do Coolify.

## 2. A aplicação

**New Resource → Application → Public Repository** (ou o GitHub App, se o repositório for privado), com:

| Campo | Valor |
|---|---|
| Repositório e branch | `https://github.com/Casmei/agent-desk`, `main` |
| Build Pack | Dockerfile |
| Base Directory | `/` (o Dockerfile usa a raiz do monorepo como contexto) |
| Dockerfile Location | `/apps/api/Dockerfile` |
| Ports Exposes | `3000` |
| Domínio | o domínio público da API, com `https://` (o Coolify emite o certificado) |

**Health check:** o Dockerfile já declara um `HEALTHCHECK` que chama `GET /health`. A rota responde `503` se o Postgres ou o Redis estiverem fora, e aí o container fica `unhealthy`.

**Migrations:** não precisa de comando de pré-deploy. A API aplica as migrations ao subir ([ADR 0017](../decisions/0017-migrations-on-startup.md)), e uma migration quebrada impede a subida.

## Deploy automático

Cada push na `main` (o merge de um PR) roda a CI. Se `quality`, `integration` e `build` passarem, o job `deploy` do `.github/workflows/ci.yml` chama `POST /api/v1/deploy` do Coolify para a API e o painel web e acompanha os dois deploys até eles terminarem. Um deploy que falha aparece como falha na CI. Só um deploy roda por vez (`concurrency: deploy-production`).

O job usa, no repositório do GitHub:

| Nome | Tipo | Valor |
|---|---|---|
| `COOLIFY_TOKEN` | secret | Token da API do Coolify com acesso de deploy à aplicação. |
| `COOLIFY_URL` | variável | `https://panel.byal.com.br` |
| `COOLIFY_APP_UUID` | variável | O id da aplicação da API no Coolify (aparece na URL dela no painel). |
| `COOLIFY_WEB_APP_UUID` | variável | O id da aplicação do painel web no Coolify. |

Para trocar o token: `gh secret set COOLIFY_TOKEN --repo Casmei/agent-desk`.

## 3. Variáveis de ambiente

Em **Environment Variables** da aplicação:

| Variável | Valor |
|---|---|
| `NODE_ENV` | `production` (logs em JSON) |
| `PORT` | `3000` |
| `LOG_LEVEL` | `log` |
| `DATABASE_URL` | a URL interna do Postgres |
| `REDIS_URL` | a URL interna do Redis |
| `ADMIN_TOKEN` | `openssl rand -hex 32`. Abre só as rotas de operação (criar negócio e usuário). |
| `JWT_SECRET` | `openssl rand -hex 32`. Assina o login; trocar derruba todas as sessões ([ADR 0029](../decisions/0029-login-with-jwt-cookie.md)). |
| `SECRET_ENCRYPTION_KEY` | `openssl rand -hex 32`. **Guarde num cofre:** perder ou trocar invalida os segredos gravados ([ADR 0016](../decisions/0016-secret-encryption.md)). |
| `S3_ENDPOINT` | a URL pública do storage dos anexos (`https://agent-desk-storage.byal.com.br`). Precisa ser pública, porque o painel abre as fotos por URL assinada nela ([ADR 0033](../decisions/0033-attachment-storage.md)). |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | as credenciais do storage: o `SERVICE_USER_S3` e o `SERVICE_PASSWORD_64_S3` do serviço `agent-desk-storage` no Coolify. |

Para enviar traces, métricas e logs ao OpenObserve ([ADR 0019](../decisions/0019-observability-opentelemetry-openobserve.md)), acrescente:

| Variável | Valor |
|---|---|
| `OTEL_SERVICE_NAME` | `agent-desk-api` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `https://<openobserve>/api/default` |
| `OTEL_EXPORTER_OTLP_HEADERS` | `Authorization=Basic%20<base64 de email:senha>` |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/protobuf` |
| `OTEL_TRACES_EXPORTER` | `otlp` |
| `OTEL_METRICS_EXPORTER` | `otlp` |
| `OTEL_LOGS_EXPORTER` | `otlp` |

Sem `OTEL_EXPORTER_OTLP_ENDPOINT`, a instrumentação não inicia.

Segredos ficam só nas variáveis do Coolify, nunca no repositório nem na imagem. Sem uma variável obrigatória, ou com formato inválido, a API não sobe e o log diz qual está errada.

## 4. Conferir

```bash
curl -s https://<api>/health
```

Esperado: `{"status":"ok", …}` com `database` e `redis` em `up`.

## 5. Criar o negócio e o usuário

O operador cria cada negócio e o usuário dele com o `ADMIN_TOKEN` ([ADR 0029](../decisions/0029-login-with-jwt-cookie.md)) e entrega o e-mail e a senha à pessoa.

1. **Crie o negócio** e guarde o `id` da resposta.

   ```bash
   curl -s -X POST https://<api>/businesses \
     -H 'content-type: application/json' -H "x-admin-token: $ADMIN_TOKEN" \
     -d '{"name":"Loja da Ana"}'
   ```

2. **Crie o usuário** do negócio, com uma senha de 8 a 128 caracteres.

   ```bash
   curl -s -X POST https://<api>/businesses/<id do negócio>/users \
     -H 'content-type: application/json' -H "x-admin-token: $ADMIN_TOKEN" \
     -d '{"name":"Ana","email":"ana@loja.com","password":"<senha>"}'
   ```

3. **Entre como o usuário** para os passos seguintes. O cookie fica em `cookies.txt`.

   ```bash
   curl -s -X POST https://<api>/auth/login -c cookies.txt \
     -H 'content-type: application/json' \
     -d '{"email":"ana@loja.com","password":"<senha>","remember":true}'
   ```

   No painel, o mesmo e-mail e a mesma senha entram pela tela de login.

## 6. Ligar a Evolution

Os passos usam o cookie do login: tudo o que for cadastrado fica no negócio do usuário.

1. **Cadastre a credencial da Evolution** e guarde o `id` da resposta.

   ```bash
   curl -s -X POST https://<api>/credentials/evolution -b cookies.txt \
     -H 'content-type: application/json' \
     -d '{"name":"Evolution","baseUrl":"https://<evolution>","apiKey":"<token da instância>"}'
   ```

2. **Registre a conexão** com a credencial e guarde o `id` e o `webhookToken` da resposta. O token aparece só nessa resposta.

   ```bash
   curl -s -X POST https://<api>/channel-connections/evolution -b cookies.txt \
     -H 'content-type: application/json' \
     -d '{"credentialId":"<id da credencial>","instanceName":"<instância>"}'
   ```

3. **Aponte o webhook da instância** para a API, com o token no header:

   ```bash
   curl -s -X POST https://<evolution>/webhook/set/<instância> \
     -H "apikey: <token da instância>" -H 'content-type: application/json' \
     -d '{"webhook":{"enabled":true,"url":"https://<api>/webhooks/evolution/<id>","headers":{"x-webhook-token":"<webhookToken>"},"events":["MESSAGES_UPSERT","CALL"]}}'
   ```

4. **Mande uma mensagem** para o número conectado. Nos logs da aplicação no Coolify aparece uma linha JSON com `"message":"channel inbound received"`, `connectionId` e `kind` (`contact_message` para texto ou áudio do contato).

Se a Evolution e a API estiverem no mesmo servidor do Coolify, a `baseUrl` pode ser a URL interna da Evolution. A URL do webhook precisa ser uma que a Evolution alcance: a pública da API ou a interna.

## 7. Observabilidade

Abra o OpenObserve (`https://<openobserve>`), entre com o e-mail e a senha do `OTEL_EXPORTER_OTLP_HEADERS` e use a organização `default`:

- **Traces:** lista as requisições, com os spans de HTTP, Nest e Redis. Consultas ao Postgres não aparecem como spans.
- **Logs:** o stream `default` traz as mesmas linhas do stdout, com `trace_id` e `span_id` para ir do log ao trace.

## 8. Painel web

O painel (`apps/web`) é outra aplicação do Coolify, no mesmo projeto. O `apps/web/Dockerfile` faz o build do Vite e serve os arquivos com nginx. O nginx encaminha `/api/*` para a API, como o proxy do Vite faz em desenvolvimento, então a API não precisa de CORS ([ADR 0025](../decisions/0025-web-panel-stack.md)).

| Campo | Valor |
|---|---|
| Repositório e branch | `https://github.com/Casmei/agent-desk`, `main` |
| Build Pack | Dockerfile |
| Base Directory | `/` |
| Dockerfile Location | `/apps/web/Dockerfile` |
| Ports Exposes | `80` |
| Domínio | `https://agent-desk.byal.com.br` |

Variável de ambiente:

| Variável | Valor |
|---|---|
| `API_UPSTREAM` | A URL da API, sem barra no fim (hoje, `https://ctwbeqt2s4pmhrevethuhfnz.byal.com.br`). Sem ela, o nginx não sobe. |

O nginx não repassa `X-Forwarded-Proto` à API: o proxy do Coolify na frente dela redireciona para https quando recebe `http`, e o painel recebia um 302.

A URL do webhook que o painel mostra passa pelo painel (`https://agent-desk.byal.com.br/api/webhooks/evolution/<id>`). Ela funciona, mas a Evolution também pode usar a URL direta da API.

Para conferir:

```bash
curl -s https://agent-desk.byal.com.br/api/health
```

## Deploy do M9: recadastro

O deploy do M9 apaga os dados que existiam antes dos negócios (migration `0022`, [ADR 0028](../decisions/0028-multi-tenant-by-business.md)). Antes do deploy:

1. **Guarde o que vai ser recadastrado**, com o `ADMIN_TOKEN` da versão anterior: as instruções e as configurações do agente (`GET /agents`), as skills (`GET /skills`) e as ferramentas (`GET /tools`). As credenciais não voltam com os segredos: tenha à mão a chave da Evolution, a chave do OpenRouter e os cabeçalhos das ferramentas.
2. **Acrescente o `JWT_SECRET`** nas variáveis da API.

Depois do deploy:

1. Crie o seu negócio e o seu usuário (passo 5) e entre no painel.
2. Recadastre as credenciais, a conexão (com o webhook novo na Evolution, passo 6), o agente com a credencial do OpenRouter, as skills e as ferramentas, e associe as skills e as ferramentas ao agente.
3. Crie os negócios e os usuários dos testadores do beta. Cada testador cadastra a credencial do OpenRouter dele (ou a que o operador criou para ele, com limite de crédito).

