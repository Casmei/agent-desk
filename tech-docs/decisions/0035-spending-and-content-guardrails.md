# 0035. Guardrails de gasto e de conteúdo

- **Status:** Aceita
- **Data:** 2026-12-04
- **Quem decidiu:** dono do projeto (limite no agente, um PR só) e Claude (o resto)

## Contexto

O M7 fecha o MVP com dois guardrails: o de gasto (`Usage` e `SpendingLimit`, REQ-US-01 a 04) e o de conteúdo (`ForbiddenTerm`, REQ-CG-01 a 04). Os requisitos dizem o que acontece, mas deixam em aberto onde ficam os limites, a unidade do dinheiro, qual fuso conta o "dia" do agente, como um termo é comparado com o texto e em que ponto da execução cada conferência entra.

## Decisão

- **Os dois limites de gasto ficam no agente**, como colunas anuláveis de `agents`: `spending_limit_per_conversation_micro_usd` e `spending_limit_per_day_micro_usd`. Nulo quer dizer sem limite, e esse é o padrão. Cada agente tem os seus valores, porque o custo depende do modelo que ele usa.
- **Dinheiro em micro-dólares inteiros** (`bigint`), na API também. O OpenRouter devolve o custo em créditos, e um crédito é um dólar. Converter para real exigiria uma cotação diária.
- **Cada chamada ao modelo vira uma linha de `usages`**, com modelo, tokens e custo, gravada logo depois da chamada. Assim o gasto fica registrado mesmo quando a execução é descartada depois. A porta `LlmProvider` passou a devolver o `usage` de cada chamada.
- **Os limites são conferidos antes de cada chamada ao modelo**, em todas as iterações. O gasto da conversa é a soma de `usages` da conversa. O gasto do dia é a soma de `usages` do agente desde a meia-noite, no fuso das travas de envio da conexão da conversa (`America/Sao_Paulo` por padrão). Ao atingir um limite, o caso de uso `CheckSpendingLimits`, do módulo `usage`, emite `SpendingLimitReached` e pede o handoff (`spending_limit_reached`), no mesmo formato de `CheckAutomaticSending`. A execução termina descartada com `spending_limit_reached`.
- **O termo da lista negra é comparado por palavra inteira**, sem maiúsculas, acentos e pontuação: o texto e o termo viram palavras minúsculas sem acento, separadas por um espaço, e o termo precisa aparecer como sequência de palavras. Não há tipo palavra/frase guardado: uma frase é só um termo com mais de uma palavra. "promoção" bloqueia "PROMOCAO!", mas "ass" não bloqueia "passagem".
- **A resposta do agente é conferida dentro do laço de iterações**, antes da entrega. Na primeira violação, o modelo recebe uma mensagem com os termos e reescreve; a reescrita consome uma iteração. Se a reescrita ainda violar, ou se não houver iteração livre, `MessageBlocked` é emitido, a conversa vai para humano (`message_blocked`) e a execução termina descartada com `message_blocked`. As legendas das fotos também são conferidas.
- **O aviso de ouvinte (`send_channel_message`) é conferido antes das travas de envio.** Com termo proibido, nada sai e o bloqueio vai para o log (`channel message blocked`, `reason: forbidden_terms`), como os bloqueios das travas.
- O `startOfDayIn` saiu de `sending-guards/domain` para `shared/time`, porque agora dois módulos contam o dia.

## Alternativas consideradas

- **Limites numa configuração geral do negócio:** um valor para todos os agentes, mais uma tabela e uma tela. Prende agentes com modelos de preços diferentes ao mesmo número e continua sem um teto somado do negócio. Fica para depois do MVP, se precisar.
- **Limites em reais:** exigiria uma cotação e deixaria o limite oscilando com o câmbio.
- **Fuso fixo ou em UTC:** em UTC, o dia viraria às 21h em Brasília. As travas de envio já guardam o fuso da conexão, então reaproveitamos esse valor.
- **Comparação por substring:** bloquearia palavras inocentes que contêm o termo ("ass" em "passagem").
- **Coluna de tipo (palavra ou frase):** a comparação por sequência de palavras já trata os dois casos, então a coluna não teria efeito.

## Consequências

- Com o limite da conversa atingido, devolver a conversa ao agente faz a próxima execução voltar para humano logo de cara. Para o agente responder de novo, é preciso subir ou limpar o limite (`PATCH /agents/:id`).
- Com o limite diário atingido, toda conversa do agente que receber mensagem vai para humano até a meia-noite.
- Um agente que atende conexões com fusos diferentes conta o dia pelo fuso da conexão de cada conversa.
- Quem trocar de provedor de modelo precisa preencher `usage` com o custo em micro-dólares; sem custo informado, o gasto registrado é zero e os limites não pegam.
