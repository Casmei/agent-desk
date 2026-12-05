import { describe, expect, it } from 'vitest';
import type {
  ContactMessage,
  ListContactMessages,
} from '../../conversations/application/list-contact-messages.use-case.js';
import type {
  ConversationHistoryMessage,
  ListConversationHistory,
} from '../../conversations/application/list-conversation-history.use-case.js';
import type { GetConversationContact } from '../../conversations/application/get-conversation-contact.use-case.js';
import type {
  HandOffConversation,
  HandOffConversationInput,
} from '../../conversations/application/hand-off-conversation.use-case.js';
import type {
  EventPublisher,
  NewDomainEvent,
} from '../../../shared/events/event-publisher.port.js';
import { HANDOFF_TO_HUMAN_TOOL } from '../../tools/application/built-in-tools.js';
import type {
  CredentialWithSecrets,
  FindCredential,
} from '../../credentials/application/find-credential.use-case.js';
import type {
  CallTool,
  CallToolInput,
} from '../../tools/application/call-tool.use-case.js';
import type {
  ListToolCallsByAgentRuns,
  ToolCallOutput,
} from '../../tools/application/list-tool-calls-by-agent-runs.use-case.js';
import type { ToolOutput } from '../../tools/application/tool.port.js';
import type { FindViolatedTerms } from '../../content-guard/application/find-violated-terms.use-case.js';
import type {
  CheckSpendingLimits,
  CheckSpendingLimitsInput,
  SpendingLimitScope,
} from '../../usage/application/check-spending-limits.use-case.js';
import type { RecordUsage } from '../../usage/application/record-usage.use-case.js';
import type { NewUsage } from '../../usage/domain/usage.entity.js';
import { Agent } from '../domain/agent.entity.js';
import { AgentRun } from '../domain/agent-run.entity.js';
import { LlmProviderUnavailableError } from '../domain/llm-provider-unavailable.error.js';
import { REPLY_FORMAT, type ReplyPart } from '../domain/reply-parts.js';
import { Skill } from '../domain/skill.entity.js';
import type { AgentRunPort } from './agent-run.port.js';
import type { AgentSkillPort } from './agent-skill.port.js';
import type { AgentPort } from './agent.port.js';
import type { DeliverAgentReply } from './deliver-agent-reply.use-case.js';
import { ExecuteAgentRun } from './execute-agent-run.use-case.js';
import type { ListAgentTools } from './list-agent-tools.use-case.js';
import type { OpenDebounceWindow } from './open-debounce-window.use-case.js';
import type {
  LlmCompletion,
  LlmCompletionInput,
  LlmProvider,
  LlmUsage,
} from './llm-provider.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const credential: CredentialWithSecrets = {
  id: '00000000-0000-7000-8000-0000000000c9',
  type: 'openrouter',
  settings: {},
  secrets: { apiKey: 'sk-or-v1-secret' },
};
const agent = Agent.create({
  businessId,
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
  historyMessageCount: 3,
  credentialId: credential.id,
});
const exchanges = Skill.create({
  businessId,
  name: 'Política de trocas',
  instructions: 'Trocas em até 7 dias com nota fiscal.',
});
const stockTool: ToolOutput = {
  id: '00000000-0000-7000-8000-0000000000d2',
  name: 'consultar_estoque',
  description: 'Consulta o estoque de um produto pelo SKU.',
  parameters: { type: 'object', properties: { sku: { type: 'string' } } },
  method: 'GET',
  url: 'https://erp.loja.com/estoque/{sku}',
  credentialId: null,
  createdAt: new Date(1795800000_000),
  updatedAt: new Date(1795800000_000),
};
const contact = {
  id: '00000000-0000-7000-8000-0000000000c2',
  address: '100000000000001@lid',
  name: 'Maria',
};
const text = (value: string): ReplyPart => ({ type: 'text', text: value });
/** The final text of the model, in the structured format of the reply. */
const structured = (...parts: (string | ReplyPart)[]) =>
  JSON.stringify({
    parts: parts.map((part) => (typeof part === 'string' ? text(part) : part)),
  });

/** What the stubbed model spends on every call. */
const usage: LlmUsage = {
  model: 'openai/gpt-4o-mini-2024-07-18',
  promptTokens: 194,
  completionTokens: 12,
  costMicroUsd: 123,
};

const askForStock: Omit<LlmCompletion, 'usage'> = {
  text: '',
  toolCalls: [
    { id: 'call-1', name: 'consultar_estoque', arguments: { sku: 'CAM-AZUL' } },
  ],
};
const run = AgentRun.start({
  businessId,
  conversationId: '00000000-0000-7000-8000-0000000000c1',
  agentId: agent.id,
  batchUntil: new Date(1795800010_000),
});
const history: ConversationHistoryMessage[] = [
  {
    author: 'contact',
    content: 'Oi',
    isAudio: false,
    isImage: false,
    inReplyTo: null,
    sentAt: new Date(1795800000_000),
  },
  {
    author: 'human',
    content: 'Olá! Já te ajudo.',
    isAudio: false,
    isImage: false,
    inReplyTo: null,
    sentAt: new Date(1795800005_000),
  },
  {
    author: 'contact',
    content: 'Tem camiseta azul?',
    isAudio: false,
    isImage: false,
    inReplyTo: null,
    sentAt: new Date(1795800010_000),
  },
];

function executeWith({
  complete = async () => ({ text: structured('Temos sim!'), toolCalls: [] }),
  delivered = 'sent',
  newMessages = [],
  consecutiveSuperseded = 0,
  runAgent = agent,
  agentTools = [],
  completedRuns = [],
  pastToolCalls = [],
  toolResult = '{"qty":3}',
  spendingLimitReachedAtCall,
  forbiddenTerms = [],
}: {
  complete?: (
    input: LlmCompletionInput,
  ) => Promise<Omit<LlmCompletion, 'usage'>>;
  delivered?:
    | 'sent'
    | 'owner_is_human'
    | 'superseded'
    | 'sending_paused'
    | 'daily_limit_reached';
  newMessages?: ContactMessage[];
  consecutiveSuperseded?: number;
  runAgent?: Agent;
  agentTools?: ToolOutput[];
  completedRuns?: AgentRun[];
  pastToolCalls?: ToolCallOutput[];
  toolResult?: string;
  /** The call to the model (from 1) that finds a spending limit reached. */
  spendingLimitReachedAtCall?: number;
  forbiddenTerms?: string[];
} = {}) {
  const deliveries: {
    parts: ReplyPart[];
    interruptibleAfter: Date | null;
  }[] = [];
  const reopenedWindows: string[] = [];
  const calls: LlmCompletionInput[] = [];
  const finished: AgentRun[] = [];
  const historyAsked: { until: Date; limit: number }[] = [];
  const toolCalls: CallToolInput[] = [];
  const completedRunsAsked: { conversationId: string; since: Date }[] = [];
  const toolCallsAsked: string[][] = [];
  const handOffs: HandOffConversationInput[] = [];
  const published: NewDomainEvent[] = [];
  const usages: NewUsage[] = [];
  const limitChecks: CheckSpendingLimitsInput[] = [];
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
  const listAgentTools = {
    execute: async () => agentTools,
  } as unknown as ListAgentTools;
  const getConversationContact = {
    execute: async () => contact,
  } as unknown as GetConversationContact;
  const callTool = {
    execute: async (input: CallToolInput) => {
      toolCalls.push(input);
      return { content: toolResult };
    },
  } as unknown as CallTool;
  const listToolCallsByAgentRuns = {
    execute: async ({ agentRunIds }: { agentRunIds: string[] }) => {
      toolCallsAsked.push(agentRunIds);
      return pastToolCalls;
    },
  } as unknown as ListToolCallsByAgentRuns;
  const findCredential = {
    execute: async ({ credentialId }: { credentialId: string }) =>
      credentialId === credential.id ? credential : null,
  } as unknown as FindCredential;
  const llm: LlmProvider = {
    credentialType: 'openrouter',
    complete: async (input) => {
      calls.push(input);
      return { ...(await complete(input)), usage };
    },
  };
  const recordUsage = {
    execute: async (recorded: NewUsage) => {
      usages.push(recorded);
    },
  } as unknown as RecordUsage;
  const checkSpendingLimits = {
    execute: async (
      input: CheckSpendingLimitsInput,
    ): Promise<SpendingLimitScope | null> => {
      limitChecks.push(input);
      return limitChecks.length === spendingLimitReachedAtCall
        ? 'conversation'
        : null;
    },
  } as unknown as CheckSpendingLimits;
  const findViolatedTerms = {
    execute: async ({ texts }: { texts: string[] }) =>
      forbiddenTerms.filter((term) =>
        texts.some((text) => text.includes(term)),
      ),
  } as unknown as FindViolatedTerms;
  const agentRuns: AgentRunPort = {
    lastOf: async () => null,
    startIfIdle: async () => true,
    finish: async (finishedRun) => {
      finished.push(finishedRun);
    },
    failStale: async () => {},
    consecutiveSupersededOf: async () => consecutiveSuperseded,
    findCompletedSince: async (_businessId, conversationId, since) => {
      completedRunsAsked.push({ conversationId, since });
      return completedRuns;
    },
    insights: async () => {
      throw new Error('not used');
    },
  };
  const deliverAgentReply = {
    execute: async (delivery: {
      parts: ReplyPart[];
      interruptibleAfter: Date | null;
    }) => {
      deliveries.push({
        parts: delivery.parts,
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
  const handOffConversation = {
    execute: async (input: HandOffConversationInput) => {
      handOffs.push(input);
      return true;
    },
  } as unknown as HandOffConversation;
  const events: EventPublisher = {
    publish: async (event) => {
      published.push(event);
    },
  };
  return {
    execute: new ExecuteAgentRun(
      agents,
      agentSkills,
      listAgentTools,
      listConversationHistory,
      listContactMessages,
      getConversationContact,
      findCredential,
      llm,
      callTool,
      listToolCallsByAgentRuns,
      agentRuns,
      deliverAgentReply,
      openDebounceWindow,
      handOffConversation,
      events,
      recordUsage,
      checkSpendingLimits,
      findViolatedTerms,
    ),
    deliveries,
    reopenedWindows,
    calls,
    finished,
    historyAsked,
    toolCalls,
    completedRunsAsked,
    toolCallsAsked,
    handOffs,
    published,
    usages,
    limitChecks,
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
        tools: [HANDOFF_TO_HUMAN_TOOL],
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
        replyFormat: REPLY_FORMAT,
      },
    ]);
  });

  it('delivers the parts of the reply of the model and completes the run', async () => {
    const { execute, finished, deliveries } = executeWith({
      complete: async () => ({
        text: structured('Temos sim!', 'Qual tamanho?'),
        toolCalls: [],
      }),
    });

    const executed = await execute.execute(run);

    expect(deliveries).toEqual([
      {
        parts: [text('Temos sim!'), text('Qual tamanho?')],
        interruptibleAfter: run.batchUntil,
      },
    ]);
    expect(executed).toEqual({
      outcome: 'replied',
      parts: [text('Temos sim!'), text('Qual tamanho?')],
    });
    expect(finished[0]).toMatchObject({ id: run.id, status: 'completed' });
    expect(finished[0]?.finishedAt).toBeInstanceOf(Date);
  });

  it('offers the tools associated with the agent to the model', async () => {
    const { execute, calls } = executeWith({ agentTools: [stockTool] });

    await execute.execute(run);

    expect(calls[0]?.tools).toEqual([
      {
        name: 'consultar_estoque',
        description: 'Consulta o estoque de um produto pelo SKU.',
        parameters: { type: 'object', properties: { sku: { type: 'string' } } },
      },
      HANDOFF_TO_HUMAN_TOOL,
    ]);
  });

  it('hands the conversation over without replying when the model calls handoff_to_human', async () => {
    const { execute, handOffs, deliveries, finished } = executeWith({
      complete: async () => ({
        text: '',
        toolCalls: [
          {
            id: 'call-1',
            name: 'handoff_to_human',
            arguments: {
              reason: 'customer_asked_for_human',
              summary: 'Quer falar com uma pessoa sobre um pedido atrasado.',
            },
          },
        ],
      }),
    });

    const executed = await execute.execute(run);

    expect(handOffs).toEqual([
      {
        businessId,
        conversationId: run.conversationId,
        reason: 'customer_asked_for_human',
        summary: 'Quer falar com uma pessoa sobre um pedido atrasado.',
      },
    ]);
    expect(deliveries).toHaveLength(0);
    expect(executed).toEqual({
      outcome: 'discarded',
      reason: 'handoff_requested',
    });
    expect(finished[0]?.discardReason).toBe('handoff_requested');
  });

  it('calls the tool the model asked for and gives the result back to the model', async () => {
    const answers = [
      askForStock,
      { text: structured('Temos 3!'), toolCalls: [] },
    ];
    const { execute, calls, toolCalls, deliveries } = executeWith({
      agentTools: [stockTool],
      complete: async () => answers.shift() ?? { text: '', toolCalls: [] },
    });

    await execute.execute(run);

    expect(toolCalls).toEqual([
      {
        businessId,
        toolId: stockTool.id,
        arguments: { sku: 'CAM-AZUL' },
        agentRunId: run.id,
        conversation: { id: run.conversationId },
        contact,
      },
    ]);
    expect(calls[1]?.messages.slice(-2)).toEqual([
      { role: 'assistant', content: '', toolCalls: askForStock.toolCalls },
      { role: 'tool', toolCallId: 'call-1', content: '{"qty":3}' },
    ]);
    expect(deliveries).toEqual([
      { parts: [text('Temos 3!')], interruptibleAfter: run.batchUntil },
    ]);
  });

  it('sends a photo the model took from a tool result, and drops one it did not', async () => {
    const photo = 'https://fotos.loja.com/realme-c71.jpeg?token=abc';
    const answers = [
      askForStock,
      {
        text: structured(
          text('Olha o que tenho'),
          { type: 'image', url: photo, caption: 'Realme C71' },
          { type: 'image', url: 'https://inventada.com/x.jpeg', caption: 'X' },
        ),
        toolCalls: [],
      },
    ];
    const { execute, deliveries } = executeWith({
      agentTools: [stockTool],
      toolResult: JSON.stringify({ fotos: [photo] }),
      complete: async () => answers.shift() ?? { text: '', toolCalls: [] },
    });

    await execute.execute(run);

    expect(deliveries[0]?.parts).toEqual([
      text('Olha o que tenho'),
      { type: 'image', url: photo, caption: 'Realme C71' },
    ]);
  });

  it('sends the model the tool calls of the previous completed runs in the history', async () => {
    const previousRun = new AgentRun({
      ...run.complete(),
      id: '00000000-0000-7000-8000-0000000000c7',
    });
    const pastCall: ToolCallOutput = {
      id: '00000000-0000-7000-8000-0000000000c8',
      agentRunId: previousRun.id,
      toolName: 'consultar_estoque',
      arguments: { sku: 'CAM-AZUL' },
      status: 'succeeded',
      response: '{"qty":3}',
      error: null,
      createdAt: new Date(1795800002_000),
    };
    const { execute, calls, completedRunsAsked, toolCallsAsked } = executeWith({
      completedRuns: [previousRun],
      pastToolCalls: [pastCall],
    });

    await execute.execute(run);

    expect(completedRunsAsked).toEqual([
      { conversationId: run.conversationId, since: history[0]?.sentAt },
    ]);
    expect(toolCallsAsked).toEqual([[previousRun.id]]);
    expect(calls[0]?.messages.slice(1)).toEqual([
      { role: 'user', content: 'Oi' },
      {
        role: 'assistant',
        content: '',
        toolCalls: [
          {
            id: pastCall.id,
            name: 'consultar_estoque',
            arguments: { sku: 'CAM-AZUL' },
          },
        ],
      },
      { role: 'tool', toolCallId: pastCall.id, content: '{"qty":3}' },
      { role: 'assistant', content: 'Olá! Já te ajudo.' },
      { role: 'user', content: 'Tem camiseta azul?' },
    ]);
  });

  it('tells the model when it asks for a tool the agent does not have', async () => {
    const answers = [
      askForStock,
      { text: structured('Não sei.'), toolCalls: [] },
    ];
    const { execute, calls, toolCalls } = executeWith({
      complete: async () => answers.shift() ?? { text: '', toolCalls: [] },
    });

    await execute.execute(run);

    expect(toolCalls).toHaveLength(0);
    expect(calls[1]?.messages.at(-1)).toEqual({
      role: 'tool',
      toolCallId: 'call-1',
      content: JSON.stringify({ error: 'unknown tool consultar_estoque' }),
    });
  });

  it('discards the run when the model still asks for a tool at the last iteration', async () => {
    const { execute, calls, toolCalls, deliveries, finished } = executeWith({
      agentTools: [stockTool],
      complete: async () => askForStock,
    });

    const executed = await execute.execute(run);

    expect(calls).toHaveLength(5);
    expect(toolCalls).toHaveLength(4);
    expect(deliveries).toHaveLength(0);
    expect(executed).toEqual({
      outcome: 'discarded',
      reason: 'max_iterations_reached',
    });
    expect(finished[0]).toMatchObject({
      status: 'discarded',
      discardReason: 'max_iterations_reached',
    });
  });

  it('hands the conversation over when the model still asks for a tool at the last iteration', async () => {
    const { execute, handOffs } = executeWith({
      agentTools: [stockTool],
      complete: async () => askForStock,
    });

    await execute.execute(run);

    expect(handOffs).toEqual([
      {
        businessId,
        conversationId: run.conversationId,
        reason: 'max_iterations_reached',
        summary: null,
      },
    ]);
  });

  it('publishes AgentRunFailed when the run fails', async () => {
    const { execute, published, handOffs } = executeWith({
      complete: async () => {
        throw new LlmProviderUnavailableError();
      },
    });

    await execute.execute(run);

    expect(published).toEqual([
      {
        businessId,
        type: 'AgentRunFailed',
        data: {
          agentRunId: run.id,
          conversationId: run.conversationId,
          reason: 'LlmProviderUnavailableError',
        },
      },
    ]);
  });

  it('hands the conversation over when the run fails, so the contact is not left without an answer', async () => {
    const { execute, handOffs } = executeWith({
      complete: async () => ({ text: 'Temos sim!', toolCalls: [] }),
    });

    await execute.execute(run);

    expect(handOffs).toEqual([
      {
        businessId,
        conversationId: run.conversationId,
        reason: 'agent_run_failed',
        summary:
          'O agente não conseguiu responder e o cliente está sem resposta.',
      },
    ]);
  });

  it('fails the run when the agent has no credential', async () => {
    const withoutCredential = Agent.create({
      businessId,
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

  it('fails the run without sending when the reply is not in the structured format', async () => {
    const { execute, finished, deliveries } = executeWith({
      complete: async () => ({ text: 'Temos sim!', toolCalls: [] }),
    });

    const executed = await execute.execute(run);

    expect(executed).toEqual({
      outcome: 'failed',
      reason: 'InvalidAgentReplyError',
    });
    expect(deliveries).toHaveLength(0);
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
      { parts: [text('Temos sim!')], interruptibleAfter: null },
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
      isImage: false,
      inReplyTo: null,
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
  it('records what every call to the model spent, even when the run is discarded', async () => {
    const { execute, usages } = executeWith({
      agentTools: [stockTool],
      complete: async () => askForStock,
      runAgent: agent.update({ maxIterations: 2 }),
    });

    await execute.execute(run);

    expect(usages).toEqual([
      {
        businessId,
        agentRunId: run.id,
        conversationId: run.conversationId,
        agentId: agent.id,
        ...usage,
      },
      {
        businessId,
        agentRunId: run.id,
        conversationId: run.conversationId,
        agentId: agent.id,
        ...usage,
      },
    ]);
  });

  it('checks the spending limits of the agent before every call to the model', async () => {
    const { execute, limitChecks } = executeWith({
      runAgent: agent.update({
        spendingLimitPerConversationMicroUsd: 500_000,
        spendingLimitPerDayMicroUsd: 5_000_000,
      }),
    });

    await execute.execute(run);

    expect(limitChecks).toEqual([
      {
        businessId,
        agentRunId: run.id,
        conversationId: run.conversationId,
        agentId: agent.id,
        spendingLimitPerConversationMicroUsd: 500_000,
        spendingLimitPerDayMicroUsd: 5_000_000,
      },
    ]);
  });

  it('stops at a spending limit without calling the model again or replying', async () => {
    const { execute, calls, deliveries, finished } = executeWith({
      agentTools: [stockTool],
      complete: async () => askForStock,
      spendingLimitReachedAtCall: 2,
    });

    const executed = await execute.execute(run);

    expect(calls).toHaveLength(1);
    expect(deliveries).toHaveLength(0);
    expect(executed).toEqual({
      outcome: 'discarded',
      reason: 'spending_limit_reached',
    });
    expect(finished[0]?.discardReason).toBe('spending_limit_reached');
  });

  it('gives the model the forbidden terms of its reply and sends the clean rewrite', async () => {
    let answer = 0;
    const { execute, calls, deliveries } = executeWith({
      forbiddenTerms: ['promoção', 'concorrente'],
      complete: async () => ({
        text: structured(
          ++answer === 1 ? 'Temos promoção hoje!' : 'Temos sim!',
        ),
        toolCalls: [],
      }),
    });

    await execute.execute(run);

    expect(calls).toHaveLength(2);
    expect(calls[1]?.messages.slice(-2)).toEqual([
      { role: 'assistant', content: structured('Temos promoção hoje!') },
      {
        role: 'user',
        content:
          '[Sua resposta não foi enviada porque tem termos proibidos: "promoção". Reescreva a resposta sem eles.]',
      },
    ]);
    expect(deliveries[0]?.parts).toEqual([text('Temos sim!')]);
  });

  it('blocks a rewrite that still has a forbidden term, with MessageBlocked and a handoff', async () => {
    const { execute, deliveries, published, handOffs, finished } = executeWith({
      forbiddenTerms: ['promoção'],
      complete: async () => ({
        text: structured('Temos promoção hoje!'),
        toolCalls: [],
      }),
    });

    const executed = await execute.execute(run);

    expect(deliveries).toHaveLength(0);
    expect(published).toEqual([
      {
        businessId,
        type: 'MessageBlocked',
        data: {
          agentRunId: run.id,
          conversationId: run.conversationId,
          terms: ['promoção'],
        },
      },
    ]);
    expect(handOffs).toEqual([
      {
        businessId,
        conversationId: run.conversationId,
        reason: 'message_blocked',
        summary:
          'A resposta do agente tinha termos da lista negra e não foi enviada. O cliente está sem resposta.',
      },
    ]);
    expect(executed).toEqual({
      outcome: 'discarded',
      reason: 'message_blocked',
    });
    expect(finished[0]?.discardReason).toBe('message_blocked');
  });

  it('counts the rewrite as an iteration, so the last one blocks without a rewrite', async () => {
    const { execute, calls, deliveries } = executeWith({
      forbiddenTerms: ['promoção'],
      runAgent: agent.update({ maxIterations: 1 }),
      complete: async () => ({
        text: structured('Temos promoção hoje!'),
        toolCalls: [],
      }),
    });

    expect(await execute.execute(run)).toEqual({
      outcome: 'discarded',
      reason: 'message_blocked',
    });
    expect(calls).toHaveLength(1);
    expect(deliveries).toHaveLength(0);
  });

  it('checks the caption of a photo against the forbidden terms', async () => {
    const { execute, published } = executeWith({
      forbiddenTerms: ['promoção'],
      agentTools: [stockTool],
      toolResult: '{"photo":"https://cdn.loja.com/azul.jpg"}',
      complete: async (input) =>
        input.messages.some((message) => message.role === 'tool')
          ? {
              text: structured({
                type: 'image',
                url: 'https://cdn.loja.com/azul.jpg',
                caption: 'Em promoção',
              }),
              toolCalls: [],
            }
          : askForStock,
    });

    await execute.execute(run);

    expect(published).toMatchObject([
      { type: 'MessageBlocked', data: { terms: ['promoção'] } },
    ]);
  });
});
