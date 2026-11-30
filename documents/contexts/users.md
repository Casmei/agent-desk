# Contexto: Usuários (`users`)

## Propósito do contexto

Diz quem entra no painel e de qual negócio essa pessoa é. A decisão está na [ADR 0029](../../tech-docs/decisions/0029-login-with-jwt-cookie.md).

Termos e nomes de código seguem o [glossário](../ubiquitous-language.md).

## Diagrama de entidades

```mermaid
flowchart LR
    User["User"]
    Business["Business"]:::external

    User -->|pertence a| Business

    classDef external stroke-dasharray: 5 5,fill:#f5f5f5,color:#555
```

A entidade tracejada pertence ao contexto de [negócios](businesses.md).

## Entidades e regras

- **`User`**: nome, e-mail e senha (guardada só como hash). Pertence a um negócio só.

Regras:

- **Sem cadastro aberto:** o operador cria o usuário de um negócio, com o token de administração: `POST /businesses/:businessId/users` (`{ name, email, password }`), e entrega o e-mail e a senha à pessoa. Negócio que não existe dá `404`.
- **E-mail único na instalação**, sem diferença de maiúsculas e minúsculas. Um e-mail repetido dá `409`.
- **Senha** de 8 a 128 caracteres, sem exigir símbolo nem maiúscula.
- **Login:** `POST /auth/login` (`{ email, password, remember }`) grava o token de acesso no cookie `access_token`. Com `remember`, o cookie dura 7 dias; sem isso, some quando o navegador fecha. E-mail desconhecido e senha errada dão o mesmo `401`.
- **Limite:** 5 tentativas de login por minuto para o mesmo e-mail (`429`).
- **Sair:** `POST /auth/logout` apaga o cookie.
- **Quem está logado:** `GET /auth/profile` devolve `{ id, businessId, name, email }`.

## Eventos que emite / consome

- **Emite:** nenhum.
- **Consome:** nenhum.
