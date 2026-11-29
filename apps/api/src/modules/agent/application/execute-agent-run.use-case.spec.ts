import { describe, expect, it } from 'vitest';
import type {
  ContactMessage,
  ListContactMessages,
} from '../../conversations/application/list-contact-messages.use-case.js';
import type {
  ConversationHistoryMessage,
  ListConversationHistory,
} from '../../conversations/application/list-conversation-history.use-case.js';
import type {
  CredentialWithSecrets,
  FindCredential,
} from '../../credentials/application/find-credential.use-case.js';
import { Agent } from '../domain/agent.entity.js';
import { AgentRun } from '../domain/agent-run.entity.js';
import { LlmProviderUnavailableError } from '../domain/llm-provider-unavailable.error.js';
import { Skill } from '../domain/skill.entity.js';
import type { AgentRunPort } from './agent-run.port.js';
import type { AgentSkillPort } from './agent-skill.port.js';
import type { AgentPort } from './agent.port.js';
import type { DeliverAgentReply } from './deliver-agent-reply.use-case.js';
import { ExecuteAgentRun } from './execute-agent-run.use-case.js';
import type { OpenDebounceWindow } from './open-debounce-window.use-case.js';
import type { LlmCompletionInput, LlmProvider } from './llm-provider.port.js';

const credential: CredentialWithSecrets = {
  id: '00000000-0000-7000-8000-0000000000c9',
  type: 'openrouter',
  settings: {},
  secrets: { apiKey: 'sk-or-v1-secret' },
};
const agent = Agent.create({
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
  historyMessageCount: 3,
  credentialId: credential.id,
});
const exchanges = Skill.create({
  name: 'Política de trocas',
  instructions: 'Trocas em até 7 dias com nota fiscal.',
});
const run = AgentRun.start({
  conversationId: '00000000-0000-7000-8000-0000000000c1',
  agentId: agent.id,
  batchUntil: new Date(1795800010_000),
});
const history: ConversationHistoryMessage[] = [
  {
    author: 'contact',
    content: 'Oi',
    isAudio: false,
    sentAt: new Date(1795800000_000),
  },
  {
    author: 'human',
    content: 'Olá! Já te ajudo.',
    isAudio: false,
    sentAt: new Date(1795800005_000),
  },
  {
    author: 'contact',
    content: 'Tem camiseta azul?',
    isAudio: false,
    sentAt: new Date(1795800010_000),
  },
];

function executeWith({
  complete = async () => ({ text: 'Temos sim!' }),
  delivered = 'sent',
  newMessages = [],
  consecutiveSuperseded = 0,
  runAgent = agent,
}: {
  complete?: LlmProvider['complete'];
  delivered?:
    | 'sent'
    | 'owner_is_human'
    | 'superseded'
    | 'sending_paused'
    | 'daily_limit_reached';
  newMessages?: ContactMessage[];
  consecutiveSuperseded?: number;
  runAgent?: Agent;
} = {}) {
  const deliveries: { text: string; interruptibleAfter: Date | null }[] = [];
  const reopenedWindows: string[] = [];
  const calls: LlmCompletionInput[] = [];
  const finished: AgentRun[] = [];
  const historyAsked: { until: Date; limit: number }[] = [];
  const agents: AgentPort = {
    list: async () => [runAgent],
    findById: async () => runAgent,
    save: async () => {},
  };
  const agentSkills: AgentSkillPort = {
    associate: async () => {},
    dissociate: async () => {},
    skillsOf: async () => [exchanges],
  };
  const listConversationHistory = {
    execute: async ({ until, limit }: { until: Date; limit: number }) => {
      historyAsked.push({ until, limit });
      return history;
    },
  } as unknown as ListConversationHistory;
  const listContactMessages = {
    execute: async () => newMessages,
  } as unknown as ListContactMessages;
  const findCredential = {
    execute: async ({ credentialId }: { credentialId: string }) =>
      credentialId === credential.id ? credential : null,
  } as unknown as FindCredential;
  const llm: LlmProvider = {
    credentialType: 'openrouter',
    complete: async (input) => {
      calls.push(input);
      return complete(input);
    },
  };
  const agentRuns: AgentRunPort = {
    lastOf: async () => null,
    startIfIdle: async () => true,
    finish: async (finishedRun) => {
      finished.push(finishedRun);
    },
    failStale: async () => {},
    consecutiveSupersededOf: async () => consecutiveSuperseded,
  };
  const deliverAgentReply = {
    execute: async (delivery: {
      text: string;
      interruptibleAfter: Date | null;
    }) => {
      deliveries.push({
        text: delivery.text,
        interruptibleAfter: delivery.interruptibleAfter,
      });
      return delivered;
    },
  } as unknown as DeliverAgentReply;
  const openDebounceWindow = {
    execute: async ({ conversationId }: { conversationId: string }) => {
      reopenedWindows.push(conversationId);
    },
  } as unknown as OpenDebounceWindow;
  return {
    execute: new ExecuteAgentRun(
      agents,
      agentSkills,
      listConversationHistory,
      listContactMessages,
      findCredential,
      llm,
      agentRuns,
      deliverAgentReply,
      openDebounceWindow,
    ),
    deliveries,
    reopenedWindows,
    calls,
    finished,
    historyAsked,
  };
}

const newMessage: ContactMessage = {
  id: 'm9',
  content: 'Na verdade, quero a verde',
  sentAt: new Date(1795800020_000),
};

describe('ExecuteAgentRun', () => {
  it('asks the model with the instructions, the skills and the recent history', async () => {
    const { execute, calls, historyAsked } = executeWith();

    await execute.execute(run);

    expect(historyAsked).toEqual([{ until: run.batchUntil, limit: 3 }]);
    expect(calls).toEqual([
      {
        credential,
        model: 'openai/gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content:
              'Você atende os clientes da loja.\n\n## Política de trocas\n\nTrocas em até 7 dias com nota fiscal.',
          },
          { role: 'user', content: 'Oi' },
          { role: 'assistant', content: 'Olá! Já te ajudo.' },
          { role: 'user', content: 'Tem camiseta azul?' },
        ],
      },
    ]);
  });

  it('delivers the reply of the model and completes the run', async () => {
    const { execute, finished, deliveries } = executeWith();

    const executed = await execute.execute(run);

    expect(deliveries).toEqual([
      { text: 'Temos sim!', interruptibleAfter: run.batchUntil },
    ]);
    expect(executed).toEqual({ outcome: 'replied', text: 'Temos sim!' });
    expect(finished[0]).toMatchObject({ id: run.id, status: 'completed' });
    expect(finished[0]?.finishedAt).toBeInstanceOf(Date);
  });

  it('fails the run when the agent has no credential', async () => {
    const withoutCredential = Agent.create({
      name: 'Atendente da loja',
      model: 'openai/gpt-4o-mini',
      instructions: 'Você atende os clientes da loja.',
    });
    const { execute, calls, finished } = executeWith({
      runAgent: withoutCredential,
    });

    const executed = await execute.execute(run);

    expect(executed).toEqual({
      outcome: 'failed',
      reason: 'LlmCredentialMissingError',
    });
    expect(calls).toHaveLength(0);
    expect(finished[0]).toMatchObject({ id: run.id, status: 'failed' });
  });

  it('fails the run when the model provider fails', async () => {
    const { execute, finished } = executeWith({
      complete: async () => {
        throw new LlmProviderUnavailableError();
      },
    });

    const executed = await execute.execute(run);

    expect(executed).toEqual({
      outcome: 'failed',
      reason: 'LlmProviderUnavailableError',
    });
    expect(finished[0]).toMatchObject({ id: run.id, status: 'failed' });
  });

  it('discards the run when a human took the conversation before the reply went out', async () => {
    const { execute, finished } = executeWith({ delivered: 'owner_is_human' });

    const executed = await execute.execute(run);

    expect(executed).toEqual({
      outcome: 'discarded',
      reason: 'human_takeover',
    });
    expect(finished[0]).toMatchObject({
      status: 'discarded',
      discardReason: 'human_takeover',
    });
  });

  it('discards the run when the contact wrote again while the model was thinking', async () => {
    const { execute, finished, deliveries, reopenedWindows } = executeWith({
      newMessages: [newMessage],
    });

    const executed = await execute.execute(run);

    expect(executed).toEqual({
      outcome: 'discarded',
      reason: 'superseded_by_new_message',
    });
    expect(deliveries).toHaveLength(0);
    expect(finished[0]).toMatchObject({
      status: 'discarded',
      discardReason: 'superseded_by_new_message',
    });
    expect(reopenedWindows).toEqual([run.conversationId]);
  });

  it('discards the run when the contact wrote again during the typing wait', async () => {
    const { execute, finished } = executeWith({ delivered: 'superseded' });

    expect(await execute.execute(run)).toEqual({
      outcome: 'discarded',
      reason: 'superseded_by_new_message',
    });
    expect(finished[0]?.discardReason).toBe('superseded_by_new_message');
  });

  it('sends anyway after the maximum of interruptions in a row', async () => {
    const { execute, deliveries } = executeWith({
      newMessages: [newMessage],
      consecutiveSuperseded: agent.maxInterruptions,
    });

    expect(await execute.execute(run)).toMatchObject({ outcome: 'replied' });
    expect(deliveries).toEqual([
      { text: 'Temos sim!', interruptibleAfter: null },
    ]);
  });

  it('reopens the window when messages are waiting after the reply went out', async () => {
    const { execute, reopenedWindows } = executeWith({
      newMessages: [newMessage],
      consecutiveSuperseded: agent.maxInterruptions,
    });

    await execute.execute(run);

    expect(reopenedWindows).toEqual([run.conversationId]);
  });

  it('leaves the window closed when no message is waiting', async () => {
    const { execute, reopenedWindows } = executeWith();

    await execute.execute(run);

    expect(reopenedWindows).toEqual([]);
  });

  it('tells the model about an audio it cannot hear instead of its content', async () => {
    history.push({
      author: 'contact',
      content: '[mensagem em áudio]',
      isAudio: true,
      sentAt: new Date(1795800011_000),
    });
    const { execute, calls } = executeWith();

    await execute.execute(run);
    history.pop();

    expect(calls[0]?.messages.at(-1)).toEqual({
      role: 'user',
      content:
        '[O contato mandou um áudio, e você não consegue ouvir áudios. Peça, com gentileza, que ele escreva a mensagem.]',
    });
  });

  it('discards the run with the guard that blocked the reply', async () => {
    const { execute, finished } = executeWith({ delivered: 'sending_paused' });

    expect(await execute.execute(run)).toEqual({
      outcome: 'discarded',
      reason: 'sending_paused',
    });
    expect(finished[0]?.discardReason).toBe('sending_paused');
  });
});
