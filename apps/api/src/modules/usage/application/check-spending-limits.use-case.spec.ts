import { describe, expect, it } from 'vitest';
import type { GetConversationDestination } from '../../conversations/application/get-conversation-destination.use-case.js';
import type {
  HandOffConversation,
  HandOffConversationInput,
} from '../../conversations/application/hand-off-conversation.use-case.js';
import type { GetSendingGuardSettings } from '../../sending-guards/application/get-sending-guard-settings.use-case.js';
import type {
  EventPublisher,
  NewDomainEvent,
} from '../../../shared/events/event-publisher.port.js';
import { CheckSpendingLimits } from './check-spending-limits.use-case.js';
import type { UsagePort } from './usage.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';
const run = {
  businessId,
  agentRunId: '00000000-0000-7000-8000-0000000000a1',
  conversationId: '00000000-0000-7000-8000-0000000000c1',
  agentId: '00000000-0000-7000-8000-0000000000a9',
};

function checkWith({
  conversationCost = 0,
  agentCostToday = 0,
}: {
  conversationCost?: number;
  agentCostToday?: number;
} = {}) {
  const agentCostAsked: Date[] = [];
  const handOffs: HandOffConversationInput[] = [];
  const published: NewDomainEvent[] = [];
  const usages: UsagePort = {
    record: async () => {},
    costOfConversation: async () => conversationCost,
    costOfAgentSince: async (_businessId, _agentId, since) => {
      agentCostAsked.push(since);
      return agentCostToday;
    },
    insights: async () => {
      throw new Error('not used');
    },
  };
  const getConversationDestination = {
    execute: async () => ({
      channelConnectionId: '00000000-0000-7000-8000-000000000001',
      contactAddress: '100000000000001@lid',
    }),
  } as unknown as GetConversationDestination;
  const getSendingGuardSettings = {
    execute: async () => ({ timeZone: 'America/Sao_Paulo' }),
  } as unknown as GetSendingGuardSettings;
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
    check: new CheckSpendingLimits(
      usages,
      getConversationDestination,
      getSendingGuardSettings,
      handOffConversation,
      events,
    ),
    agentCostAsked,
    handOffs,
    published,
  };
}

describe('CheckSpendingLimits', () => {
  it('lets the call go when the agent has no limits', async () => {
    const { check, published } = checkWith({
      conversationCost: 9_000_000,
      agentCostToday: 9_000_000,
    });

    const reached = await check.execute({
      ...run,
      spendingLimitPerConversationMicroUsd: null,
      spendingLimitPerDayMicroUsd: null,
    });

    expect(reached).toBeNull();
    expect(published).toEqual([]);
  });

  it('lets the call go under both limits', async () => {
    const { check, handOffs } = checkWith({
      conversationCost: 499_999,
      agentCostToday: 4_999_999,
    });

    const reached = await check.execute({
      ...run,
      spendingLimitPerConversationMicroUsd: 500_000,
      spendingLimitPerDayMicroUsd: 5_000_000,
    });

    expect(reached).toBeNull();
    expect(handOffs).toEqual([]);
  });

  it('stops at the limit of the conversation, with SpendingLimitReached and a handoff', async () => {
    const { check, published, handOffs } = checkWith({
      conversationCost: 500_000,
    });

    const reached = await check.execute({
      ...run,
      spendingLimitPerConversationMicroUsd: 500_000,
      spendingLimitPerDayMicroUsd: 5_000_000,
    });

    expect(reached).toBe('conversation');
    expect(published).toEqual([
      {
        businessId,
        type: 'SpendingLimitReached',
        data: {
          scope: 'conversation',
          agentRunId: run.agentRunId,
          conversationId: run.conversationId,
          agentId: run.agentId,
          limitMicroUsd: 500_000,
          spentMicroUsd: 500_000,
        },
      },
    ]);
    expect(handOffs).toEqual([
      {
        businessId,
        conversationId: run.conversationId,
        reason: 'spending_limit_reached',
        summary: expect.any(String),
      },
    ]);
  });

  it('stops at the daily limit of the agent, counted since midnight in the time zone of the connection', async () => {
    const { check, published, agentCostAsked } = checkWith({
      agentCostToday: 5_000_100,
    });

    const reached = await check.execute({
      ...run,
      spendingLimitPerConversationMicroUsd: null,
      spendingLimitPerDayMicroUsd: 5_000_000,
    });

    expect(reached).toBe('agent_daily');
    expect(published).toMatchObject([
      {
        type: 'SpendingLimitReached',
        data: {
          scope: 'agent_daily',
          limitMicroUsd: 5_000_000,
          spentMicroUsd: 5_000_100,
        },
      },
    ]);
    const midnightInSaoPaulo = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      hourCycle: 'h23',
      hour: 'numeric',
      minute: 'numeric',
    }).format(agentCostAsked[0]);
    expect(midnightInSaoPaulo).toBe('00:00');
  });
});
