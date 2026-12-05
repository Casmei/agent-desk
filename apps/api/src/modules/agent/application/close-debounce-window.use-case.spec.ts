import { describe, expect, it } from 'vitest';
import type { GetConversationOwner } from '../../conversations/application/get-conversation-owner.use-case.js';
import type {
  ContactMessage,
  ListContactMessages,
} from '../../conversations/application/list-contact-messages.use-case.js';
import { AgentRun } from '../domain/agent-run.entity.js';
import type { AgentRunPort } from './agent-run.port.js';
import type { ExecuteAgentRun } from './execute-agent-run.use-case.js';
import { CloseDebounceWindow } from './close-debounce-window.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const conversationId = '00000000-0000-7000-8000-0000000000c1';
const agentId = '00000000-0000-7000-8000-0000000000a1';

const at = (seconds: number) => new Date(1795800000_000 + seconds * 1000);
const message = (id: string, seconds: number): ContactMessage => ({
  id,
  content: `mensagem ${id}`,
  sentAt: at(seconds),
});

function closeWith({
  owner = { type: 'agent', agentId },
  messages = [],
  lastRun = null,
  idle = true,
}: {
  owner?: Awaited<ReturnType<GetConversationOwner['execute']>>;
  messages?: ContactMessage[];
  lastRun?: AgentRun | null;
  idle?: boolean;
}) {
  const asked: { sentAfter: Date | null }[] = [];
  const started: AgentRun[] = [];
  const executed: AgentRun[] = [];
  const staleChecks: { conversationId: string; startedBefore: Date }[] = [];
  const getConversationOwner = {
    execute: async () => owner,
  } as unknown as GetConversationOwner;
  const listContactMessages = {
    execute: async ({ sentAfter }: { sentAfter: Date | null }) => {
      asked.push({ sentAfter });
      return messages;
    },
  } as unknown as ListContactMessages;
  const agentRuns: AgentRunPort = {
    lastOf: async () => lastRun,
    startIfIdle: async (run) => {
      if (idle) started.push(run);
      return idle;
    },
    finish: async () => {},
    consecutiveSupersededOf: async () => 0,
    findCompletedSince: async () => [],
    insights: async () => {
      throw new Error('not used');
    },
    failStale: async (_businessId, staleConversationId, startedBefore) => {
      staleChecks.push({ conversationId: staleConversationId, startedBefore });
    },
  };
  const executeAgentRun = {
    execute: async (run: AgentRun) => {
      executed.push(run);
      return { outcome: 'replied', text: 'Oi!' };
    },
  } as unknown as ExecuteAgentRun;
  return {
    close: new CloseDebounceWindow(
      getConversationOwner,
      listContactMessages,
      agentRuns,
      executeAgentRun,
    ),
    asked,
    started,
    executed,
    staleChecks,
  };
}

describe('CloseDebounceWindow', () => {
  it('starts one agent run with every message of the window', async () => {
    const { close, started } = closeWith({
      messages: [message('m1', 0), message('m2', 3), message('m3', 6)],
    });

    const closed = await close.execute({ businessId, conversationId });

    expect(started).toHaveLength(1);
    expect(started[0]).toMatchObject({
      conversationId,
      agentId,
      status: 'running',
      batchUntil: at(6),
    });
    expect(closed).toEqual({
      outcome: 'agent_run_started',
      agentRunId: started[0]?.id,
      messageIds: ['m1', 'm2', 'm3'],
      executed: { outcome: 'replied', text: 'Oi!' },
    });
  });

  it('takes only the messages after the batch of the previous run', async () => {
    const lastRun = AgentRun.start({
      businessId,
      conversationId,
      agentId,
      batchUntil: at(6),
    });
    const { close, asked } = closeWith({
      lastRun,
      messages: [message('m4', 20)],
    });

    await close.execute({ businessId, conversationId });

    expect(asked).toEqual([{ sentAfter: at(6) }]);
  });

  it('does nothing when a human took the conversation in the meantime', async () => {
    const { close, started } = closeWith({
      owner: { type: 'human' },
      messages: [message('m1', 0)],
    });

    expect(await close.execute({ businessId, conversationId })).toEqual({
      outcome: 'owner_is_human',
    });
    expect(started).toHaveLength(0);
  });

  it('does nothing when there is no new message', async () => {
    const { close, started } = closeWith({ messages: [] });

    expect(await close.execute({ businessId, conversationId })).toEqual({
      outcome: 'no_new_message',
    });
    expect(started).toHaveLength(0);
  });

  it('does not start a second run while one is running', async () => {
    const { close } = closeWith({
      messages: [message('m1', 0)],
      idle: false,
    });

    expect(await close.execute({ businessId, conversationId })).toEqual({
      outcome: 'agent_run_in_progress',
    });
  });

  it('executes the agent run it started', async () => {
    const { close, started, executed } = closeWith({
      messages: [message('m1', 0)],
    });

    await close.execute({ businessId, conversationId });

    expect(executed).toEqual(started);
  });

  it('fails a run stuck for more than 5 minutes before starting a new one', async () => {
    const { close, staleChecks } = closeWith({ messages: [message('m1', 0)] });
    const before = Date.now();

    await close.execute({ businessId, conversationId });

    expect(staleChecks).toHaveLength(1);
    expect(staleChecks[0]?.conversationId).toBe(conversationId);
    expect(
      before - (staleChecks[0]?.startedBefore.getTime() ?? 0),
    ).toBeGreaterThanOrEqual(5 * 60 * 1000);
  });
});
