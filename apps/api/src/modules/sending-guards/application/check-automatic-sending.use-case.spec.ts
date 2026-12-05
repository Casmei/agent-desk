import { describe, expect, it } from 'vitest';
import type { CountAgentMessagesSince } from '../../conversations/application/count-agent-messages-since.use-case.js';
import type { GetConversationDestination } from '../../conversations/application/get-conversation-destination.use-case.js';
import type {
  HandOffConversation,
  HandOffConversationInput,
} from '../../conversations/application/hand-off-conversation.use-case.js';
import type {
  EventPublisher,
  NewDomainEvent,
} from '../../../shared/events/event-publisher.port.js';
import { SendingGuardSettings } from '../domain/sending-guard-settings.entity.js';
import { CheckAutomaticSending } from './check-automatic-sending.use-case.js';
import { CheckSendingGuards } from './check-sending-guards.use-case.js';
import type { SendingGuardSettingsPort } from './sending-guard-settings.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const channelConnectionId = '00000000-0000-7000-8000-000000000001';

function checkWith({
  settings,
  sentToday = 0,
}: {
  settings: SendingGuardSettings | null;
  sentToday?: number;
}) {
  const counted: { channelConnectionId: string; since: Date }[] = [];
  const handOffs: HandOffConversationInput[] = [];
  const published: NewDomainEvent[] = [];
  const stored: SendingGuardSettingsPort = {
    findByChannelConnection: async () => settings,
    save: async () => {},
  };
  const getConversationDestination = {
    execute: async () => ({
      channelConnectionId,
      contactAddress: '100000000000001@lid',
    }),
  } as unknown as GetConversationDestination;
  const countAgentMessagesSince = {
    execute: async (input: { channelConnectionId: string; since: Date }) => {
      counted.push(input);
      return sentToday;
    },
  } as unknown as CountAgentMessagesSince;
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
    check: new CheckAutomaticSending(
      getConversationDestination,
      new CheckSendingGuards(stored, countAgentMessagesSince),
      handOffConversation,
      events,
    ),
    counted,
    handOffs,
    published,
  };
}

describe('CheckAutomaticSending', () => {
  it('allows the send under the default guards', async () => {
    const { check } = checkWith({ settings: null });

    expect(await check.execute({ businessId, conversationId: 'c1' })).toBe(
      'allowed',
    );
  });

  it('blocks every automatic send while the pause is on', async () => {
    const { check } = checkWith({
      settings: SendingGuardSettings.defaults({
        businessId,
        channelConnectionId: channelConnectionId,
      }).update({
        automaticSendingPaused: true,
      }),
    });

    expect(await check.execute({ businessId, conversationId: 'c1' })).toBe(
      'paused',
    );
  });

  it('blocks the send once the daily limit of the connection is reached', async () => {
    const { check, counted } = checkWith({
      settings: SendingGuardSettings.defaults({
        businessId,
        channelConnectionId: channelConnectionId,
      }).update({
        dailyLimit: 2,
        timeZone: 'America/Manaus',
      }),
      sentToday: 2,
    });

    expect(await check.execute({ businessId, conversationId: 'c1' })).toBe(
      'daily_limit_reached',
    );
    expect(counted[0]?.channelConnectionId).toBe(channelConnectionId);
    expect(Date.now() - (counted[0]?.since.getTime() ?? 0)).toBeLessThan(
      24 * 60 * 60 * 1000,
    );
  });

  it('publishes SendingLimitReached and hands the conversation over at the daily limit', async () => {
    const { check, handOffs, published } = checkWith({
      settings: SendingGuardSettings.defaults({
        businessId,
        channelConnectionId,
      }).update({ dailyLimit: 2 }),
      sentToday: 2,
    });

    await check.execute({ businessId, conversationId: 'c1' });

    expect(published).toEqual([
      {
        businessId,
        type: 'SendingLimitReached',
        data: { channelConnectionId, conversationId: 'c1', dailyLimit: 2 },
      },
    ]);
    expect(handOffs).toEqual([
      {
        businessId,
        conversationId: 'c1',
        reason: 'daily_limit_reached',
        summary:
          'O limite diário de envios da conexão foi atingido e o cliente está sem resposta.',
      },
    ]);
  });

  it('allows the send below the daily limit', async () => {
    const { check } = checkWith({
      settings: SendingGuardSettings.defaults({
        businessId,
        channelConnectionId: channelConnectionId,
      }).update({
        dailyLimit: 2,
      }),
      sentToday: 1,
    });

    expect(await check.execute({ businessId, conversationId: 'c1' })).toBe(
      'allowed',
    );
  });
});
