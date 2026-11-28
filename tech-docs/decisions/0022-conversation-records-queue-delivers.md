# 0022. A conversa grava a mensagem de saída, e a fila a entrega pelo canal

- **Status:** Aceita
- **Data:** 2026-11-28
- **Quem decidiu:** dono do projeto

## Contexto

O M1.5 envia texto pela conexão e registra o id externo devolvido pelo provedor (REQ-CH-05). A mensagem pertence à conversa, mas quem fala com o provedor é o canal. Hoje o `channels` já chama o `conversations` para gravar o que chega pelo webhook. Se o `conversations` chamasse o `channels` de forma síncrona para enviar, os dois módulos dependeriam um do outro, e a skill `nestjs-architecture-principles` trata esse ciclo como sinal de dono mal definido.

O Chatwoot resolve o mesmo problema assim: a conversa cria a mensagem (`outgoing`), um job (`SendReplyJob`) escolhe o serviço do canal pelo tipo, e esse serviço envia, grava o id do provedor (`source_id`) ou marca a mensagem como `failed`.

O envio também vai ser assíncrono de qualquer forma no M3.7, por causa da simulação de digitação ("digitando…", espera e envio), que a arquitetura já coloca na fila.

## Decisão

- O `conversations` cria a `Message` de saída com `status = pending` e agenda o job `deliver-message`, com `{ messageId }`, na fila `message-delivery` do BullMQ ([ADR 0004](0004-redis-bullmq.md)).
- O agendamento fica atrás da porta `MessageDeliveryPort`, na `application` do `conversations`. A implementação (`MessageDeliveryQueue`) fica na `infrastructure`, com o `@nestjs/bullmq`, como manda a [documentação de filas do Nest](https://docs.nestjs.com/techniques/queues).
- O consumidor fica na `interface` do `channels`. Ele lê o destino da mensagem pela `application` do `conversations`, envia pelo `ChannelConnector` e devolve ao `conversations` o resultado: `sent` com o id externo, ou `failed`.
- O job tem 3 tentativas, com espera exponencial a partir de 1 s. Só a última falha marca a mensagem como `failed`.
- A conexão com o Redis é configurada uma vez, no `shared/queue` (`BullModule.forRoot` com o `REDIS_URL`).

## Alternativas consideradas

- **O `channels` orquestra o envio de forma síncrona:** é mais simples e não precisa de fila, mas coloca a responsabilidade da mensagem fora da conversa, e o M3.7 teria que refazer o envio como job.
- **O `conversations` chama o `channels` de forma síncrona:** cria o ciclo entre os dois módulos.

## Consequências

- A dependência entre os módulos continua num só sentido: o `channels` usa o `conversations`, tanto no recebimento quanto na entrega.
- A mensagem de saída existe antes do envio: o inbox mostra o que está pendente e o que falhou, e uma falha passageira do provedor ganha novas tentativas.
- O REQ-CH-05 passa a dizer que a falha fica gravada com `status = failed`, em vez de não gravar a mensagem.
- O M3.7 só acrescenta o atraso da digitação antes do mesmo job.
- Se o job não puder ser agendado depois de a mensagem ser gravada, ela fica em `pending` até alguém a reenviar. É um caso raro (o Redis fora do ar), aceito no MVP.
