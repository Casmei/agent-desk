# agent-desk

O agent-desk permite que qualquer comerciante pequeno ou médio tenha um agente autônomo no WhatsApp. O agente atende os contatos, consulta os sistemas do negócio (estoque, preços etc.) por meio de ferramentas e sabe a hora de passar a conversa para uma pessoa. O diferencial é a convivência: agente e humano dividem a mesma conversa (quando o humano fala, o agente se cala, e o humano devolve a conversa quando quiser), e o agente vive num ecossistema de outros agentes e automações (n8n, outros sistemas) que conversam com ele por ferramentas, eventos e API. O agente roda dentro do sistema, usando uma chave do OpenRouter cadastrada por quem instala. O projeto é aberto e cada instalação atende um comerciante.

## Status

Em construção (M0, fundação): documentos, boilerplate e CI. Ainda não há funcionalidades.

## Como subir localmente

```bash
cp .env.example .env
pnpm install
docker compose up -d postgres redis storage
pnpm dev
```

Depois do `cp`, preencha o `ADMIN_TOKEN`, o `JWT_SECRET` e a `SECRET_ENCRYPTION_KEY` no `.env`. A API não sobe sem um `ADMIN_TOKEN` e um `JWT_SECRET` de 32 ou mais caracteres nem sem uma `SECRET_ENCRYPTION_KEY` de 64 caracteres hexadecimais, então o `pnpm dev` falha até você preencher. Gere um valor para cada uma com:

```bash
openssl rand -hex 32
```

O `storage` é o S3 local (SeaweedFS) onde ficam as cópias dos anexos ([ADR 0033](tech-docs/decisions/0033-attachment-storage.md)). Ele usa o `S3_ACCESS_KEY_ID` e o `S3_SECRET_ACCESS_KEY` do `.env`, e a API cria o bucket ao subir.

Guarde a `SECRET_ENCRYPTION_KEY`: ela cifra os segredos gravados no banco, e perdê-la ou trocá-la obriga a cadastrar todos de novo (veja a [ADR 0016](tech-docs/decisions/0016-secret-encryption.md)).

Para entrar no painel, crie um negócio e um usuário com o `ADMIN_TOKEN` (o passo a passo está em [`deploy.md`](tech-docs/workflow/deploy.md#5-criar-o-negócio-e-o-usuário); troque `https://<api>` por `http://localhost:3000`) e entre com o e-mail e a senha.

O `docker compose up -d`, sem argumentos, também sobe a API em container, na porta do `PORT` do `.env` (3000 por padrão).

Depois de atualizar o código, rode `docker compose up -d --build api`, porque o compose reaproveita a imagem já construída e não a reconstrói sozinho.

A Evolution API não sobe com o `docker compose up -d`, porque está no perfil `evolution`, que é opcional. Para subi-la junto, rode `docker compose --profile evolution up -d`. O painel e a API dela ficam em `http://localhost:8080`, com a chave do `EVOLUTION_API_KEY` do `.env`.

## Testar a API com o Insomnia

A coleção [`insomnia/agent-desk.yaml`](insomnia/agent-desk.yaml) (formato v5 do Insomnia) traz as rotas da API de gestão, com a resposta esperada na descrição de cada uma. No Insomnia, use **Import** e escolha o arquivo.

Depois, em **Manage Environments**, preencha no ambiente base:

| Variável | Valor |
|---|---|
| `admin_token` | O `ADMIN_TOKEN` do seu `.env`. |
| `evolution_api_key` | A chave de API da instância na Evolution. |
| `evolution_instance_name` | O nome da instância na Evolution. |

Escolha o ambiente pelo lugar onde a API roda:
- **Local (pnpm dev):** a API fala com a Evolution em `http://localhost:8080`.
- **Docker compose (API em container):** a API fala com a Evolution pelo nome do serviço, em `http://evolution:8080`.

Nos dois casos, o Insomnia chama a API em `http://localhost:3000`. Não salve tokens reais no arquivo da coleção.

## Mapa de pastas

| Pasta | Conteúdo |
|---|---|
| `documents/` | O negócio: o quê e por quê. Comece por [`documents/overview.md`](documents/overview.md). |
| `tech-docs/` | A técnica: como. Comece por [`tech-docs/overview.md`](tech-docs/overview.md). |
| `apps/` | Aplicações: `api` (NestJS) e `web` (Vite + React). |
| `packages/` | Pacotes de configuração compartilhada. |
| `insomnia/` | Coleção do Insomnia para testar a API à mão. |

## Licença

[MIT](LICENSE).
