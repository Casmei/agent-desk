# 0036. Indicadores por módulo, compostos na tela Início

- **Status:** Aceita
- **Data:** 2026-12-04
- **Quem decidiu:** dono do projeto (um endpoint por módulo) e Claude (a janela calculada pelo web)

## Contexto

A tela Início mostra, num período (hoje, 7 dias ou 30 dias), números que pertencem a quatro módulos:
- conversas, mensagens, handoffs e o que aguarda um humano (`conversations`);
- execuções do agente (`agent`);
- gasto e tokens (`usage`);
- envios automáticos do dia (`sending-guards`).

O `layers.md` proíbe que a infraestrutura de um módulo leia ou faça join com as tabelas de outro. A tela serve para mostrar ao comerciante, no fim do teste, o valor que o agente entregou, então os números precisam ser calculados por quem é dono do dado.

## Decisão

- **Cada módulo expõe os próprios indicadores** num `GET` que recebe uma janela (`from`, inclusivo, e `to`, exclusivo):
  - `GET /conversations/insights`, que também recebe a janela anterior (`previousFrom`, `previousTo`), o fuso (`timeZone`) e o agrupamento do gráfico (`interval=hour|day`);
  - `GET /agent-runs/insights`;
  - `GET /usages/insights`.
- O `GET /channel-connections/{id}/sending-guards` passa a devolver também `sentToday`.
- **A tela compõe**: lê as travas de envio, que dão o fuso, e chama os três indicadores em paralelo. Cada card carrega e falha sozinho.
- **O web calcula a janela** no fuso das travas de envio. Ele também calcula a janela anterior, que é a mesma janela recuada 1, 7 ou 30 dias de calendário. A API não conhece "hoje" nem "30 dias", só janelas.
- A validação da janela é compartilhada em `shared/time/time-window.dto.ts`, porque os três controllers a usam.

## Alternativas consideradas

- **Um módulo `overview` com um `GET /overview` único:** seria uma chamada só. Em troca, criaria um módulo que só agrega, e cada métrica ainda precisaria de um caso de uso exposto em cada módulo. Uma falha em qualquer parte também derrubaria a tela inteira.
- **Consulta única com join entre as tabelas dos módulos:** fere o `layers.md`.
- **A API calcular o período (`period=today|7d|30d`):** a regra do fuso e da janela anterior ficaria repetida em três módulos.

## Consequências

- Um indicador novo entra no módulo dono do dado, no endpoint de insights dele.
- A tela faz quatro chamadas, uma delas antes das outras, para saber o fuso.
- Quem mudar o que conta como "resolvida pelo agente" ou "handoff" muda a consulta do módulo `conversations` e o glossário. "Handoff" na tela conta só os do agente ou do sistema; o `HumanTakeover` aparece à parte (ADR 0035, do evento do takeover).
