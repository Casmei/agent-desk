# Processo: entrega da resposta

## Objetivo

Levar a resposta final do agente até o contato, protegendo o número do negócio e a conversa. Todo envio automático passa, **nesta ordem**, pela lista negra, pelas travas de envio e pela simulação de digitação. O dono da conversa é verificado logo antes de enviar. Uma etapa que barra a mensagem impede as etapas seguintes.

## Gatilho

A `AgentRun` produz uma resposta final em texto (ver [`agent-run.md`](agent-run.md)).

## Entradas

- O texto da resposta do agente.
- Os termos da lista negra (`ForbiddenTerm`).
- A configuração das travas de envio: pausa, limite por dia e fuso.
- Os parâmetros da simulação de digitação, padrões fixos no MVP: velocidade (caracteres por segundo), atraso mínimo e atraso máximo.
- A capacidade do conector de mostrar "digitando…" (opcional).

## Saídas

- A mensagem enviada pelo conector, gravada com o id externo.
- Ou um bloqueio registrado (lista negra ou trava de envio), sem envio.
- Os eventos `MessageBlocked`, `SendingLimitReached` e `ConversationHandedOff`, conforme o caso.
- Ou uma execução descartada com `human_takeover`.

## Fluxo

```mermaid
flowchart TD
    A["Resposta final do agente"] --> B{"1. Lista negra: tem termo proibido?"}
    B -- sim --> C{"Já reescreveu?"}
    C -- não --> D["Agente recebe os termos e reescreve (conta como iteração)"]
    D --> B
    C -- sim --> E["Não envia, handoff, MessageBlocked"]
    B -- não --> F{"2. Travas: pausa ligada?"}
    F -- sim --> G["Não envia, bloqueio registrado"]
    F -- não --> H{"Limite diário atingido?"}
    H -- sim --> I["Não envia, bloqueio registrado, SendingLimitReached, handoff"]
    H -- não --> J["3 e 4. Para cada parte (no máximo 4): digitando… (se o conector suporta) e espera proporcional ao tamanho da parte"]
    J --> J2{"Chegou mensagem nova do contato durante a espera? (só antes da 1ª parte)"}
    J2 -- sim, interrompível --> J3["Não envia, descarta com superseded_by_new_message, nova DebounceWindow"]
    J2 -- não, ou máximo de interrupções atingido --> K{"5. Dono da conversa ainda é o agente?"}
    K -- não --> L["Não envia o resto; descarta com human_takeover se nenhuma parte saiu, senão completed"]
    K -- sim --> M["6. Envia a parte pelo conector"]
    M --> N["7. Registra o id externo"]
    N --> P{"Ainda há parte?"}
    P -- sim --> J
```

1. **Lista negra.** O texto de cada parte (e a legenda de cada foto) é conferido, por palavra inteira, sem diferenciar maiúsculas, acentos e pontuação. Com termo proibido, a mensagem não sai. O agente recebe os termos violados e tem **uma** chance de reescrever (a reescrita conta como iteração). Se a reescrita ainda violar, ou se não sobrar iteração para reescrever, a mensagem não sai, a execução é descartada com `message_blocked`, é feito handoff para humano e `MessageBlocked` é emitido.
2. **Travas de envio.** Com a pausa ligada, nada sai e o bloqueio é registrado. Com o limite diário de envios atingido (contado no fuso configurado), a mensagem não sai, o bloqueio é registrado, `SendingLimitReached` é emitido e a conversa vai para humano.
3. **Quebra em partes.** A resposta já vem do modelo em partes, num formato estruturado (`ReplyPart`): textos curtos (no máximo 4; o excedente vai junto no último) e fotos com legenda (no máximo 3, só com URL que veio de uma ferramenta). Os passos 4 a 7 se repetem para cada parte, na ordem. As etapas 1 e 2 valem uma vez para a resposta toda.
4. **Simulação de digitação.** O sistema mostra "digitando…" ao contato, quando o conector tem essa capacidade, e espera um tempo proporcional ao tamanho da mensagem, dentro do atraso mínimo e do máximo. Um conector sem a capacidade só aplica o atraso.
5. **Rechecagem do dono.** Depois da espera, logo antes de enviar, o dono da conversa é verificado mais uma vez. Se virou humano antes da primeira parte, a resposta não sai e a execução é descartada com `human_takeover`. Se virou humano no meio da sequência, as partes que faltam não saem, e a execução termina `completed`.
6. **Envio** da parte pelo conector: como texto, ou como imagem com legenda.
7. **Registro do id externo.** A mensagem enviada é registrada com o id externo, para que o eco que volta pelo webhook seja reconhecido (ver [`human-takeover-and-release.md`](human-takeover-and-release.md)).

## Casos de borda

- **Humano assume durante a espera de digitação:** nada é enviado e a execução fica registrada como `AgentRunDiscarded` com `human_takeover`, com os tokens e o custo já gastos.
- **Mensagem nova do contato durante a espera de digitação:** a execução ainda não enviou, então é interrompida e descartada com `superseded_by_new_message`, e uma nova `DebounceWindow` começa. Exceção: se o máximo de interrupções seguidas já foi atingido, a execução não é mais interrompida e a resposta é enviada mesmo assim.
- **Mensagem nova do contato depois da primeira parte:** a sequência termina de ser enviada; a mensagem nova entra na próxima execução.
- **Resposta fora do formato estruturado:** nada é enviado e a execução termina `failed`.
- **Conector sem "digitando…":** só o atraso é aplicado.
- **Barrada por uma etapa:** as etapas seguintes não são executadas.
- **Avisos de ouvintes:** os envios automáticos dos ouvintes (como o aviso de handoff) também passam pela lista negra e pelas travas de envio. Mensagens do humano pelo celular não passam por este processo.
- **Eco chegando antes do registro do id externo:** o conector precisa tratar essa corrida (ver o processo de assumir e devolver).

## Contextos envolvidos

- [Conteúdo (lista negra)](../contexts/content-guard.md): confere o texto contra os termos proibidos.
- [Travas de envio](../contexts/sending-guards.md): pausa e limite diário.
- [Agente](../contexts/agent.md): reescrita, simulação de digitação e descarte da execução.
- [Canais](../contexts/channels.md): "digitando…", envio e id externo.
- [Conversas](../contexts/conversations.md): verificação do dono da conversa e registro da mensagem enviada.
- [Eventos](../contexts/events.md): `MessageBlocked`, `SendingLimitReached` e `ConversationHandedOff`.
