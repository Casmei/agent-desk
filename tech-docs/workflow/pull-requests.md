# Pull requests

Como entregar mudanças no agent-desk. Os termos seguem o [glossário](../../documents/ubiquitous-language.md).

## Regras

- **Um PR = uma entrega consistente, que agrega valor.** De preferência, um caso de uso `M<n>.<k>` de [`milestones.md`](../../documents/mvp/milestones.md), entregue de ponta a ponta.
- **Sem limite de arquivos.** O tamanho do PR é o que a entrega pede. Não quebre uma entrega em PRs que, sozinhos, não agregam valor.
- **Revisão humana lê tudo.**

## Branch

Formato `m<n>/<k>-<slug>`, com o slug em inglês e em minúsculas. Exemplo: `m1/2-inbound-webhook`.

Durante a fundação (M0), os branches seguem `m0/<NN>-<slug>`, um por tarefa do plano.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/), **em inglês**:

- `feat:` funcionalidade nova
- `fix:` correção de defeito
- `docs:` documentação
- `test:` testes
- `chore:` manutenção
- `ci:` pipeline de CI

Exemplo: `feat: normalize inbound webhook payload`.

## Descrição do PR

Em **português**, preenchendo o [template](../../.github/pull_request_template.md), que é obrigatório:

1. **O que entrega**: cite o `M<n>.<k>` e os `REQ` cobertos.
2. **Por quê**: o motivo da mudança.
3. **Como testar**: comandos que o revisor pode rodar.
4. **Decisões**: ADRs criadas ou afetadas (veja [`decisions/`](../decisions/TEMPLATE.md)).
5. **Checklist**: teste antes do código, nomes do glossário, camadas respeitadas, documentos atualizados.

## Antes de abrir o PR

Rode localmente as mesmas checagens da CI, descritas em [`ci.md`](ci.md).
