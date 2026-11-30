# Segurança

## Segredos

- O token de acesso da Evolution, a chave do OpenRouter e o valor do cabeçalho das ferramentas por webhook (credencial `http_header`) são **cifrados em repouso**. Colunas têm sufixo `*_encrypted` (veja [`data-model.md`](../data-model.md)).
- Segredo nunca aparece em log, em resposta de API nem em mensagem de erro. Veja [`logging.md`](logging.md).
- Segredos que o comerciante entrega (a chave da Evolution, a do OpenRouter) nunca voltam em resposta. Segredos que o sistema gera para ele (o token do webhook) aparecem uma única vez, na resposta de criação, e ficam só como hash SHA-256 (colunas `*_hash`).
- Segredos reais não entram no repositório. Só o `.env.example`, com valores de exemplo.

## Cifra de segredos

Decidida na [ADR 0016](../decisions/0016-secret-encryption.md).

- AES-256-GCM, do `node:crypto`, com IV aleatório a cada cifra.
- A chave vem da `SECRET_ENCRYPTION_KEY`: 64 caracteres hexadecimais (32 bytes), gerada com `openssl rand -hex 32`. A aplicação não sobe com uma chave fora desse formato.
- O valor guardado tem o formato `ad-v1-<iv>-<tag>-<texto cifrado>`, em hex. Valor sem o prefixo `ad-v1-` é rejeitado na leitura.
- Os segredos ficam na [credencial](../../documents/contexts/credentials.md) ([ADR 0026](../decisions/0026-centralized-credentials.md)). O repositório de credenciais cifra ao gravar e decifra ao ler, com o `SecretCipher` (`shared/secret-encryption/`). O domínio e os casos de uso nunca veem o valor cifrado.
- Sem rotação no MVP: perder ou trocar a chave invalida todos os segredos gravados, que precisam ser cadastrados de novo.

## Token de administração

- Vem de variável de ambiente, com **no mínimo 32 caracteres**. A aplicação não sobe com um token menor.
- Protege só as rotas de operação (criar negócio e usuário), pelo header `x-admin-token` (veja [`api.md`](api.md)). Não abre a gestão.
- Nunca em log.

## Login e sessão

Decisão na [ADR 0029](../decisions/0029-login-with-jwt-cookie.md).

- **Senha:** guardada só como hash `argon2` (`password_hash`). Nunca volta em resposta nem em log. De 8 a 128 caracteres.
- **Resposta do login:** e-mail desconhecido e senha errada dão o mesmo `401`, no mesmo tempo (o e-mail desconhecido também passa por uma verificação de hash).
- **Limite:** 5 tentativas de login por minuto para o mesmo e-mail (`429`).
- **Sessão:** JWT de 7 dias no cookie `access_token` (`HttpOnly`, `SameSite=Lax`, `Secure` em produção), assinado com o `JWT_SECRET`, que tem **no mínimo 32 caracteres**. Trocar o `JWT_SECRET` derruba todas as sessões.
- O JWT e o cookie nunca vão para log.

## Configuração validada na subida

As variáveis de ambiente são validadas com **envalid** na subida. Configuração inválida impede a aplicação de subir.

## Entrada externa

- O webhook de entrada do conector é validado por **token próprio**, diferente do token de administração. Cada conexão tem o seu: o sistema o gera no registro (`ad-wh-` e 32 bytes aleatórios em hex) e o devolve uma única vez.
- O conector da Evolution envia o token no header `x-webhook-token`, configurado nos `headers` do `/webhook/set/{instance}`. A rota `POST /webhooks/evolution/:connectionId` usa o `@WebhookTokenAuth()`, que confere o token com o hash da conexão. Conexão desconhecida ou token errado dão `401`, sem revelar quais ids existem.
- Toda entrada da API é validada pelo `ValidationPipe` (class-validator) antes de chegar ao caso de uso.
