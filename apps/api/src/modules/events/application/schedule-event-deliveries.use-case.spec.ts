import { describe, expect, it } from 'vitest';
import type { DomainEvent } from '../../../shared/events/event-publisher.port.js';
import { EventSubscription } from '../domain/event-subscription.entity.js';
import type {
  EventDeliveryJob,
  EventDeliveryPort,
} from './event-delivery.port.js';
import type { EventSubscriptionPort } from './event-subscription.port.js';
import { ScheduleEventDeliveries } from './schedule-event-deliveries.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const event: DomainEvent = {
  id: '00000000-0000-7000-8000-0000000000e1',
  businessId,
  type: 'ConversationHandedOff',
  occurredAt: '2026-11-30T14:02:11.000Z',
  data: { conversationId: '00000000-0000-7000-8000-0000000000a2' },
};

function aWebhookSubscription(url: string): EventSubscription {
  return EventSubscription.create({
    businessId,
    eventType: 'ConversationHandedOff',
    settings: { action: 'webhook', url, credentialId: null },
  });
}

describe('ScheduleEventDeliveries', () => {
  it('schedules one delivery per subscription of the event', async () => {
    const n8n = aWebhookSubscription('https://n8n.loja.com/webhook/handoff');
    const crm = aWebhookSubscription('https://crm.loja.com/hooks');
    const scheduled: EventDeliveryJob[] = [];
    const subscriptions: EventSubscriptionPort = {
      list: async () => [],
      listEnabled: async () => [n8n, crm],
      findById: async () => null,
      save: async () => {},
      remove: async () => {},
    };
    const deliveries: EventDeliveryPort = {
      schedule: async (job) => {
        scheduled.push(job);
      },
    };

    await new ScheduleEventDeliveries(subscriptions, deliveries).execute(event);

    expect(scheduled).toEqual([
      { subscriptionId: n8n.id, event },
      { subscriptionId: crm.id, event },
    ]);
  });
});
