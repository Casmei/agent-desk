# Processo: o humano assume e devolve a conversa

## Objetivo

Garantir a convivência entre agente e humano na mesma conversa do WhatsApp: quando o humano fala pelo número do negócio, o agente se cala (`HumanTakeover`); quando o humano quer, devolve a conversa ao agente (`Release`). Responder enquanto o humano está no comando é a pior falha possível do produto.

## Gatilho

- **Assumir:** chega pelo conector uma mensagem enviada pelo número do negócio (celular ou WhatsApp Web), ou o humano clica em "Assumir conversa" no inbox (`POST /conversations/:conversationId/takeover`).
- **Devolver:** o humano clica em "Devolver ao agente" no inbox (`POST /conversations/:conversationId/release`).

## Entradas

- A mensagem enviada pelo número do negócio, com o id externo.
- O registro das mensagens enviadas pelo sistema, com o id externo.
- A conversa e o dono da conversa atual.
- Para a devolução: a conversa a devolver.

## Saídas

- **Assumir:** a mensagem gravada com autor `human`, o dono da conversa passando a ser humano e o evento `ConversationTakenOver` (ver [`handoff.md`](handoff.md)). Uma `AgentRun` em andamento é descartada com `human_takeover`.
- **Eco:** nenhuma mudança; a mensagem é reconhecida como do sistema e ignorada.
- **Devolver:** o dono da conversa passa a ser o agente.

## Fluxo

```mermaid
flowchart TD
    A["1. Conector recebe mensagem enviada pelo número do negócio"] --> B{"2. O id externo é de uma mensagem enviada pelo sistema?"}
    B -- sim --> C["Eco: reconhece e ignora"]
    B -- não --> D["3. HumanTakeover: grava a mensagem com autor human"]
    D --> E["Dono da conversa passa a ser humano"]
    E --> F["Descarta a AgentRun em andamento com human_takeover"]
    F --> G["Emite ConversationTakenOver"]
    G --> H["4. Agente inerte: mensagens do contato só são gravadas"]
    H --> I["5. Humano chama o endpoint de devolução (Release)"]
    I --> J["Dono da conversa passa a ser o agente"]
    J --> K["Próxima mensagem do contato abre a DebounceWindow"]
```

1. O conector recebe, pelo webhook, uma mensagem enviada pelo número do negócio e a normaliza (ver [`inbound-message.md`](inbound-message.md)).
2. **Eco ou humano.** Toda mensagem que o sistema envia é registrada com o id externo (ver [`reply-delivery.md`](reply-delivery.md)). Se a mensagem que chegou tem o id externo de uma mensagem enviada pelo sistema, é o **eco**: é reconhecida e ignorada, sem `HumanTakeover`.
3. **`HumanTakeover`.** Se a mensagem não foi enviada pelo sistema, o humano falou. A mensagem é gravada com autor `human`, o dono da conversa passa a ser humano e o `ConversationTakenOver` é emitido. Uma `AgentRun` em andamento nessa conversa é descartada com o motivo `human_takeover`, e a execução também confere o dono antes de começar e antes de enviar.
4. **Agente inerte.** Enquanto o dono da conversa é humano, as mensagens do contato são gravadas normalmente, e o agente não abre `DebounceWindow`, não inicia `AgentRun` e não envia nada.
5. **`Release`.** O humano devolve a conversa ao agente pelo botão "Devolver ao agente" do inbox, que chama o endpoint da API. O dono da conversa passa a ser o último agente que foi dono dela, e uma mensagem nova do contato volta a abrir a `DebounceWindow`.

## Casos de borda

- **Condição de corrida do eco:** o eco pode chegar pelo webhook **antes** de o envio terminar e de o id externo ser gravado. Enquanto a mensagem do sistema está `pending`, uma mensagem do próprio número com o mesmo texto para o mesmo contato é tratada como o eco dela, para que não vire `HumanTakeover`. Risco aceito: se o humano digitar exatamente o mesmo texto nesse intervalo (cerca de um segundo), a fala dele passa por eco e o dono da conversa continua sendo o agente. A próxima mensagem dele, com outro texto, dispara o `HumanTakeover`. A corrida é coberta por teste.
- **Humano fala durante a execução ou durante a espera de digitação:** nenhuma mensagem é enviada e a execução fica registrada como descartada com `human_takeover`, com os tokens e o custo já gastos.
- **Assumir pelo painel:** o botão "Assumir conversa" troca o dono para humano sem mensagem. A `AgentRun` em andamento não envia, porque a execução confere o dono antes de enviar. Responder pelo painel sem assumir não é um `HumanTakeover` (a mensagem sai pelo sistema e o eco é ignorado), por isso o inbox só mostra o composer quando o dono é humano.
- **Mensagem do contato com dono da conversa humano:** é gravada normalmente, sem efeito sobre o agente.
- **Aviso de handoff:** não sai no `HumanTakeover`. O aviso escuta `ConversationHandedOff`, e o `HumanTakeover` emite `ConversationTakenOver`, porque o humano já está na conversa. Os ouvintes cadastrados em `ConversationTakenOver` são executados.

## Contextos envolvidos

- [Canais](../contexts/channels.md): recebe e normaliza a mensagem, reconhece o eco e trata a corrida.
- [Conversas](../contexts/conversations.md): `HumanTakeover`, `Release`, dono da conversa e gravação da mensagem.
- [Agente](../contexts/agent.md): descarta a `AgentRun` com `human_takeover` e fica inerte.
- [Eventos](../contexts/events.md): entrega `ConversationTakenOver` aos ouvintes.
