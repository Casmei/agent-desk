import { describe, expect, it } from 'vitest';
import type {
  CredentialWithSecrets,
  FindCredential,
} from '../../credentials/application/find-credential.use-case.js';
import type { DomainEvent } from '../../../shared/events/event-publisher.port.js';
import { EventSubscription } from '../domain/event-subscription.entity.js';
import { DeliverEvent } from './deliver-event.use-case.js';
import type { SendChannelMessage } from './send-channel-message.use-case.js';
import type { EventSubscriptionPort } from './event-subscription.port.js';
import type {
  WebhookCaller,
  WebhookRequest,
  WebhookResponse,
} from './webhook-caller.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const headerCredential: CredentialWithSecrets = {
  id: '00000000-0000-7000-8000-0000000000d1',
  type: 'http_header',
  settings: { headerName: 'x-n8n-key' },
  secrets: { headerValue: 'n8n-secret' },
};

const event: DomainEvent = {
  id: '00000000-0000-7000-8000-0000000000e1',
  businessId,
  type: 'ConversationHandedOff',
  occurredAt: '2026-11-30T14:02:11.000Z',
  data: {
    conversationId: '00000000-0000-7000-8000-0000000000a2',
    reason: 'human_takeover',
  },
};

function deliverWith(
  subscription: EventSubscription,
  response: WebhookResponse = { ok: true },
) {
  const requests: WebhookRequest[] = [];
  const channelMessages: EventSubscription[] = [];
  const subscriptions: EventSubscriptionPort = {
    list: async () => [],
    listEnabled: async () => [],
    findById: async () => subscription,
    save: async () => {},
    remove: async () => {},
  };
  const findCredential = {
    execute: async () => headerCredential,
  } as unknown as FindCredential;
  const webhooks: WebhookCaller = {
    post: async (request) => {
      requests.push(request);
      return response;
    },
  };
  const sendChannelMessage = {
    execute: async (sent: EventSubscription) => {
      channelMessages.push(sent);
    },
  } as unknown as SendChannelMessage;
  const deliverEvent = new DeliverEvent(
    subscriptions,
    findCredential,
    webhooks,
    sendChannelMessage,
  );
  return {
    deliver: () =>
      deliverEvent.execute({ subscriptionId: subscription.id, event }),
    requests,
    channelMessages,
  };
}

function aWebhookSubscription(credentialId?: string): EventSubscription {
  return EventSubscription.create({
    businessId,
    eventType: 'ConversationHandedOff',
    settings: {
      action: 'webhook',
      url: 'https://n8n.loja.com/webhook/handoff',
      credentialId: credentialId ?? null,
    },
  });
}

describe('DeliverEvent', () => {
  it('posts the event envelope to the subscription url', async () => {
    const { deliver, requests } = deliverWith(aWebhookSubscription());

    await deliver();

    expect(requests).toEqual([
      {
        url: 'https://n8n.loja.com/webhook/handoff',
        headers: {},
        body: {
          id: event.id,
          type: 'ConversationHandedOff',
          occurredAt: '2026-11-30T14:02:11.000Z',
          data: event.data,
        },
      },
    ]);
  });

  it('sends the credential header when the subscription has one', async () => {
    const { deliver, requests } = deliverWith(
      aWebhookSubscription(headerCredential.id),
    );

    await deliver();

    expect(requests[0]?.headers).toEqual({ 'x-n8n-key': 'n8n-secret' });
  });

  it('fails when the webhook answers with an error status', async () => {
    const { deliver } = deliverWith(aWebhookSubscription(), {
      ok: false,
      error: 'HTTP 500',
    });

    await expect(deliver()).rejects.toThrow('HTTP 500');
  });

  it('runs a send_channel_message subscription through SendChannelMessage', async () => {
    const notice = EventSubscription.create({
      businessId,
      eventType: 'ConversationHandedOff',
      settings: {
        action: 'send_channel_message',
        address: '5521977776666',
        textTemplate: '{{data.summary}}',
      },
    });
    const { deliver, requests, channelMessages } = deliverWith(notice);

    await deliver();

    expect(channelMessages).toEqual([notice]);
    expect(requests).toEqual([]);
  });
});
