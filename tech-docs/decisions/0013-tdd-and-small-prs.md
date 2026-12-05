# 0013. TDD obrigatório e PRs pequenos

- **Status:** Aceita
- **Data:** 2026-11-26
- **Quem decidiu:** o dono do projeto.

## Contexto

O projeto precisa ser construído com convicção, não como um projeto "vibecodado" que não aguenta crescer. Boa parte do código é escrita com ajuda de IA, e um humano precisa revisar de verdade o que entra.

## Decisão

- **TDD obrigatório** em toda implementação: escrever o teste, vê-lo falhar, implementar o mínimo e vê-lo passar.
- **Uma entrega por PR:** cada PR é uma entrega consistente, que agrega valor sozinha. Não há limite de arquivos. (Revisado em 2026-11-27: o limite rígido de 10 virou média, com teto de 18. Revisado em 2026-12-04: o dono do projeto removeu o limite de arquivos, porque ele fatiava entregas em PRs que não agregavam valor sozinhos.)

## Alternativas consideradas

- **Testes depois do código:** tendem a ser omitidos e a confirmar o que o código já faz.
- **Limite de arquivos por PR:** adotado até 2026-12-04; fatiava entregas em pedaços sem valor próprio.

## Consequências

- Mais segurança para mudar o código e revisões que de fato acontecem.
- PRs maiores quando a entrega pede, revisados como uma unidade de valor.
