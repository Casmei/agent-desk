import { describe, expect, it } from 'vitest';
import type { GetConversationContact } from '../../conversations/application/get-conversation-contact.use-case.js';
import type { GetConversationDestination } from '../../conversations/application/get-conversation-destination.use-case.js';
import type {
  SendMessageToAddress,
  SendMessageToAddressInput,
} from '../../conversations/application/send-message-to-address.use-case.js';
import type { FindViolatedTerms } from '../../content-guard/application/find-violated-terms.use-case.js';
import type { CheckSendingGuards } from '../../sending-guards/application/check-sending-guards.use-case.js';
import type { DomainEvent } from '../../../shared/events/event-publisher.port.js';
import { EventSubscription } from '../domain/event-subscription.entity.js';
import { SendChannelMessage } from './send-channel-message.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';
const channelConnectionId = '00000000-0000-7000-8000-000000000001';

const event: DomainEvent = {
  id: '00000000-0000-7000-8000-0000000000e1',
  businessId,
  type: 'ConversationHandedOff',
  occurredAt: '2026-11-30T14:02:11.000Z',
  data: {
    conversationId: '00000000-0000-7000-8000-0000000000a2',
    reason: 'agent_cannot_help',
    summary: 'Quer a segunda via da nota.',
  },
};

function noticeTo(address: string | null): EventSubscription {
  return EventSubscription.create({
    businessId,
    eventType: 'ConversationHandedOff',
    settings: {
      action: 'send_channel_message',
      address,
      textTemplate: '{{contact.name}} ({{contact.phone}}): {{data.summary}}',
    },
  });
}

function sendWith(
  guards: 'allowed' | 'paused' | 'daily_limit_reached',
  forbiddenTerms: string[] = [],
) {
  const sent: SendMessageToAddressInput[] = [];
  const getConversationDestination = {
    execute: async () => ({ channelConnectionId, contactAddress: 'x@lid' }),
  } as unknown as GetConversationDestination;
  const getConversationContact = {
    execute: async () => ({
      id: 'contact-id',
      address: '100000000000001@lid',
      name: 'Maria',
      phone: '5511988887777',
    }),
  } as unknown as GetConversationContact;
  const checkSendingGuards = {
    execute: async () => ({ check: guards, dailyLimit: 1000 }),
  } as unknown as CheckSendingGuards;
  const findViolatedTerms = {
    execute: async ({ texts }: { texts: string[] }) =>
      forbiddenTerms.filter((term) =>
        texts.some((text) => text.includes(term)),
      ),
  } as unknown as FindViolatedTerms;
  const sendMessageToAddress = {
    execute: async (input: SendMessageToAddressInput) => {
      sent.push(input);
    },
  } as unknown as SendMessageToAddress;
  return {
    send: new SendChannelMessage(
      getConversationDestination,
      getConversationContact,
      findViolatedTerms,
      checkSendingGuards,
      sendMessageToAddress,
    ),
    sent,
  };
}

describe('SendChannelMessage', () => {
  it('sends the text of the template to the address through the connection of the conversation', async () => {
    const { send, sent } = sendWith('allowed');

    await send.execute(noticeTo('5521977776666'), event);

    expect(sent).toEqual([
      {
        businessId,
        channelConnectionId,
        address: '5521977776666',
        text: 'Maria (5511988887777): Quer a segunda via da nota.',
      },
    ]);
  });

  it('sends nothing while a sending guard blocks the connection', async () => {
    const { send, sent } = sendWith('paused');

    await send.execute(noticeTo('5521977776666'), event);

    expect(sent).toEqual([]);
  });

  it('sends nothing when the text has a forbidden term', async () => {
    const { send, sent } = sendWith('allowed', ['segunda via']);

    await send.execute(noticeTo('5521977776666'), event);

    expect(sent).toEqual([]);
  });

  it('sends nothing while the subscription has no address', async () => {
    const { send, sent } = sendWith('allowed');

    await send.execute(noticeTo(null), event);

    expect(sent).toEqual([]);
  });
});
