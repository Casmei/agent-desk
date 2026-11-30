# API HTTP

## Rotas

- REST, em inglês e no plural: `/conversations`, `/conversations/:id/release`.
- Ações que não são CRUD viram sub-recurso verbal no `POST`: `POST /conversations/:id/release`.
- A rota chama um caso de uso. Controller não tem regra de negócio.

## Paginação

Lista que cresce sem limite é paginada por **cursor** (keyset), nunca por `offset`, porque a lista muda enquanto se rola (uma conversa com mensagem nova sobe para o topo) e o `offset` repetiria ou pularia itens.

- A resposta é `{ items, nextCursor }`. O `nextCursor` é nulo na última página.
- A página seguinte vem com `?cursor=<nextCursor>&limit=<n>`. O `limit` tem padrão e máximo declarados no DTO.
- O cursor é opaco para quem chama: a `interface` o codifica (`base64url`) a partir das colunas da ordem, com o `id` no fim para desempatar, e o decodifica de volta. Um cursor que não decodifica responde `400`.
- O caso de uso recebe o cursor já decodificado (por exemplo, `{ lastMessageAt, id }`), pede `limit + 1` à porta e usa o item a mais só para saber se há próxima página.
- A consulta usa a mesma ordem do índice: `where (coluna, id) < (cursor)` e `order by coluna desc, id desc`.

Exemplo: `GET /conversations`.

## Validação de entrada

- Validação nativa do Nest: `ValidationPipe` global com `class-validator` e `class-transformer`, registrado como provider `APP_PIPE` no `AppModule` (página [Pipes](https://docs.nestjs.com/pipes), "Global scoped pipes"). Assim, os testes de integração que montam o `AppModule` validam exatamente como a produção, sem repetir a configuração.
- A entrada é declarada como classe DTO com decoradores, só na camada `interface`.
- O controller mapeia o DTO para um `input` simples (tipo da `application`) e só então chama o caso de uso. O caso de uso nunca recebe o DTO decorado.
- Variáveis de ambiente usam envalid (veja [`security.md`](security.md) e a [ADR 0007](../decisions/0007-envalid-config-and-class-validator-input.md)).

```ts
// app.module.ts
{
  provide: APP_PIPE,
  useValue: new ValidationPipe({ whitelist: true, transform: true }),
}

// interface/register-evolution-connection.dto.ts
export class RegisterEvolutionConnectionDto {
  @IsUUID() credentialId!: string;
  @IsString() @IsNotEmpty() instanceName!: string;
}

// POST /channel-connections/evolution: DTO -> input simples, depois o caso de uso
return this.registerChannelConnection.execute({
  channel: 'whatsapp',
  connector: 'evolution',
  connectorSettings: { instanceName: dto.instanceName },
  credentialId: dto.credentialId,
});
```

O caso de uso devolve um tipo de saída da `application`, nunca a entidade (o *response model* da skill `clean-architecture`; a `nestjs-best-practices` também proíbe devolver entidade do controller). O tipo é **derivado da entidade**, sem repetir campos, e é ali que sai o que não pode voltar (o hash do token do webhook, os segredos de uma credencial):

```ts
export type ChannelConnectionOutput = Omit<ChannelConnectionProps, 'webhookTokenHash'>;

const { webhookTokenHash, ...output } = connection;
return output;
```

O oxlint aceita esse idioma com `ignoreRestSiblings` (`.oxlintrc.json`).

O tipo do `input` do caso de uso é declarado na `application`; veja [`layers.md`](layers.md).

## Documentação (OpenAPI)

A API se descreve sozinha em `/docs` (interface do Swagger) e `/docs-json` (documento OpenAPI), em todos os ambientes. Regras na [ADR 0021](../decisions/0021-openapi-with-explicit-decorators.md):

- Todo controller tem `@ApiTags` e toda rota tem `@ApiOperation` e as respostas que devolve (`@ApiOkResponse`, `@ApiBadRequestResponse`…).
- Todo campo de DTO tem `@ApiProperty` (ou `@ApiPropertyOptional`), ao lado dos decoradores do `class-validator`.
- A resposta é um DTO da `interface` que `implements` o tipo de saída do caso de uso, como o `ChannelConnectionResponseDto`.
- Rota de gestão leva `@ApiSecurity('admin-token')`; o webhook leva `@ApiSecurity('webhook-token')`.

## Formato de erro

A resposta de erro é a padrão do Nest, produzida pelas [exceções HTTP nativas](https://docs.nestjs.com/exception-filters) e pelo filtro global de exceções que já vem com o framework. Não há filtro próprio.

```json
{ "statusCode": 404, "message": "Conversation not found", "error": "Not Found" }
```

- `message`: texto curto em inglês, sem dados sensíveis.
- A `interface` traduz cada erro de domínio tipado para a exceção HTTP nativa correspondente (`NotFoundException`, `ConflictException` etc.).
- Erro desconhecido vira `500` com `{ "statusCode": 500, "message": "Internal server error" }`; o detalhe vai para o log, não para a resposta.
- Falha de validação de entrada responde `400` no formato do `ValidationPipe`, com `message` trazendo a lista de problemas.
- **Exceção:** o `GET /health` responde no formato padrão do Terminus (`{ status, info, error, details }`, com `503` quando algo está fora), o formato nativo do `@nestjs/terminus`. Reescrevê-lo seria código próprio sem ganho.

## Proteção da gestão

As rotas de gestão exigem um usuário logado: o cookie `access_token`, com o JWT emitido pelo `POST /auth/login` ([ADR 0029](../decisions/0029-login-with-jwt-cookie.md)). Sem o cookie ou com cookie inválido, a resposta é `401`. Regras em [`security.md`](security.md).

- **Usuário logado por padrão:** o `AuthGuard` (`shared/auth/`) é global, e toda rota exige o cookie.
- **O negócio vem da sessão:** o controller recebe o negócio do usuário logado pelo `@CurrentBusiness()` e o repassa ao caso de uso. Nenhuma rota de gestão recebe o negócio pelo corpo ou pela URL ([ADR 0028](../decisions/0028-multi-tenant-by-business.md)). Um recurso de outro negócio responde `404`, como um que não existe.
- **`@Public()`** só em rota realmente pública, como o `GET /health` e o `POST /auth/login`.
- **Rota com autenticação própria** usa um decorator composto com `applyDecorators`, que marca a rota com `OWN_AUTH_KEY` e aplica o guard próprio, e o `AuthGuard` não a exige:
  - `@WebhookTokenAuth()` no webhook do conector (veja [`security.md`](security.md));
  - `@AdminTokenAuth()` nas rotas de operação (`/businesses`), com o header `x-admin-token`.

## Débito técnico

### Campos desconhecidos são descartados em silêncio

- **Hoje:** o `ValidationPipe` global usa `whitelist: true` sem `forbidNonWhitelisted`. Um campo que o DTO não declara é removido sem erro, em todas as rotas. Isso inclui as de gestão: um `"extra": 1` no corpo do `POST /channel-connections/evolution` é ignorado, em vez de responder `400`.
- **Por quê:** o webhook da Evolution manda dezenas de campos que não usamos (`instance`, `sender`, `apikey`, `contextInfo`…) e pode acrescentar outros a qualquer versão. Rejeitá-los faria o webhook perder mensagens. A alternativa era um `ValidationPipe` local com o parâmetro tipado como `object`, um truque que o dono do projeto recusou. Efeito colateral bom: o `apikey` da Evolution é removido na borda e não circula pela aplicação.
- **O que se perdeu:** quem chama a API de gestão não fica sabendo que mandou um campo errado (um erro de digitação no nome do campo some em silêncio).
- **Quando revisitar:** quando a API de gestão tiver clientes além do admin (o front do roadmap ou integrações de terceiros), ou quando um campo ignorado causar um bug real. Caminhos possíveis: voltar o `forbidNonWhitelisted` no global e dar às rotas de webhook uma validação tolerante própria, documentada no Nest, ou um pipe por grupo de rotas.

