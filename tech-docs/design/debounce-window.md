# Design: janela de debounce

## Visão geral

A janela de debounce (`DebounceWindow`) junta as mensagens seguidas do contato antes de o agente responder. Ela vive no módulo `agent` e roda na fila (BullMQ), do lado assíncrono da [arquitetura](../architecture.md#fronteira-síncrona-e-assíncrona). O webhook só grava a mensagem e abre (ou reinicia) a janela; quando a janela fecha, o dono da conversa é conferido de novo, e a `AgentRun` pode começar.

## Requisitos de negócio

- `documents/contexts/agent.md` e REQ-AG-03: com o agente como dono, a mensagem do contato abre a janela da conversa ou a reinicia se ela já estiver aberta. O tempo é um padrão fixo de 8 s. Três mensagens dentro de 8 s resultam numa única `AgentRun`.
- REQ-AG-04: ao fechar a janela, o dono é conferido de novo; se virou humano, nada acontece. Só existe uma `AgentRun` por conversa por vez (ver "Deixado para depois").
- `documents/contexts/conversations.md`: com dono humano, o agente não age, e a mensagem não abre janela.

## Requisitos técnicos

- O webhook responde rápido: abrir a janela é só um `add` na fila.
- Reiniciar não pode criar duas janelas para a mesma conversa, nem quando duas mensagens chegam ao mesmo tempo.
- Um webhook repetido (mensagem já gravada) não reinicia a janela.
- Sem ciclo entre módulos: `conversations` não depende de `agent`.

## Soluções candidatas

1. **Modo debounce do BullMQ.** Cada mensagem agenda o job `close-debounce-window` com `delay` de 8 s e `deduplication: { id: <conversationId>, ttl: 8000, extend: true, replace: true }`. Uma mensagem nova da mesma conversa substitui o job atrasado e reinicia o tempo ([documentação](https://docs.bullmq.io/guide/jobs/deduplication)).
2. **Job atrasado com id fixo, removido e recriado.** `jobId = conversationId`; a cada mensagem, `job.remove()` e um `add` novo.
3. **Chave no Redis com expiração e um verificador periódico.** Cada mensagem grava a hora da última mensagem; um job recorrente procura janelas vencidas.

## Avaliação

| Critério | 1. Debounce do BullMQ | 2. Remover e recriar | 3. Chave e verificador |
|---|---|---|---|
| Código nosso | um `add` com opções | `remove` + `add` | chave, verificador e varredura |
| Duas mensagens juntas | a biblioteca resolve | corrida entre `remove` e `add` | depende do verificador |
| Precisão do tempo | exata | exata | o intervalo do verificador |
| Usa a biblioteca como ela vem | sim | parcialmente | não |

## Solução escolhida

A **1**, decidida pelo dono do projeto.

- `channels` (`ReceiveChannelInbound`): depois de gravar, se a mensagem é nova (`isNew`) e o dono é o agente, chama `OpenDebounceWindow`, da `application` do `agent`.
- `agent`:
  - `OpenDebounceWindow` chama a porta `DebounceWindowPort`.
  - `DebounceWindowQueue` (`infrastructure`) implementa a porta com o modo debounce na fila `debounce-window`.
  - `DebounceWindowConsumer` (`interface`) processa o fechamento e chama `CloseDebounceWindow`.
  - `CloseDebounceWindow` confere o dono pela `application` do `conversations` (`GetConversationOwner`): `agent_run_due` se o agente ainda é o dono, `owner_is_human` se não é.
- O tempo fica em `DEBOUNCE_WINDOW_MS` (8000), no domínio do `agent`.
- Dependências: `channels → agent → conversations` e `channels → conversations`.

## Consequências

- Abrir e reiniciar a janela é uma linha de fila; a regra de reinício é da biblioteca e fica coberta por teste de integração com Redis real.
- O job carrega só o `conversationId`. As mensagens do lote são lidas do banco quando a `AgentRun` começa, não do job.
- **Início da `AgentRun`** (decisão do dono do projeto: tabela `agent_runs`, com a trava no banco):
  - com o agente ainda como dono, o `CloseDebounceWindow` lê a última execução da conversa e busca, pela `application` do `conversations` (`ListContactMessages`), as mensagens do contato enviadas depois do `batch_until` dela;
  - sem mensagem nova, termina com `no_new_message`; com mensagens, cria a `AgentRun` (`running`) com `batch_until` igual ao `sent_at` da última mensagem do lote;
  - a gravação usa `insert ... on conflict do nothing` sobre o índice único parcial `agent_runs_conversation_id_key` (`where status = 'running'`). Se outra execução está rodando, termina com `agent_run_in_progress`;
  - duas janelas fechando juntas iniciam uma execução só: a outra encontra a execução rodando ou o lote já tomado;
  - antes de iniciar, uma execução `running` da conversa iniciada há mais de 5 minutos (`AGENT_RUN_TIMEOUT_MS`) é marcada `failed`, para uma execução presa não travar a conversa;
  - a execução roda no mesmo job do fechamento (`ExecuteAgentRun`), e o BullMQ renova a trava do job enquanto ela roda.
- **Deixado para depois:**
  - a mensagem que chega com a `AgentRun` rodando, que é a interrupção do M3.6 (a documentação do BullMQ tem o `keepLastIfActive` para esse caso);
  - o tempo configurável por conexão (roadmap).
