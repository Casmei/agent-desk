import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AppModule } from '../src/app.module.js';
import { EVENT_DELIVERIES_QUEUE } from '../src/modules/events/application/event-delivery.port.js';
import { eventSubscriptions } from '../src/modules/events/infrastructure/event-subscriptions.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  DOMAIN_EVENTS_QUEUE,
  EventPublisher,
} from '../src/shared/events/event-publisher.port.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';
import {
  startWebhookReceiver,
  type WebhookReceiver,
} from './webhook-receiver.js';

const WAIT = { timeout: 3000 };

describe('event delivery', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let receiver: WebhookReceiver;
  let queues: Queue[];

  async function aWebhookSubscription(path: string, enabled = true) {
    await request(server)
      .post('/event-subscriptions')
      .set('cookie', session.cookie)
      .send({
        eventType: 'ConversationHandedOff',
        action: 'webhook',
        url: receiver.url(path),
        enabled,
      })
      .expect(201);
  }

  function publishHandoff() {
    return app.get(EventPublisher).publish({
      businessId: session.businessId,
      type: 'ConversationHandedOff',
      data: {
        conversationId: 'c-1',
        reason: 'agent_cannot_help',
        summary: null,
      },
    });
  }

  async function clear() {
    await app.get(DatabaseClient).db.delete(eventSubscriptions);
    for (const queue of queues) await queue.obliterate({ force: true });
    receiver.requests.length = 0;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
    receiver = await startWebhookReceiver();
    queues = [DOMAIN_EVENTS_QUEUE, EVENT_DELIVERIES_QUEUE].map((name) =>
      app.get(getQueueToken(name)),
    );
  });

  beforeEach(clear);

  afterAll(async () => {
    await clear();
    await receiver.close();
    await app.close();
  });

  it('delivers a published event to every enabled webhook subscription', async () => {
    await aWebhookSubscription('/n8n');
    await aWebhookSubscription('/crm');
    await aWebhookSubscription('/off', false);

    await publishHandoff();

    await vi.waitFor(() => expect(receiver.requests).toHaveLength(2), WAIT);
    expect(receiver.requests.map(({ path }) => path).sort()).toEqual([
      '/crm',
      '/n8n',
    ]);
    expect(receiver.requests[0]?.body).toEqual({
      id: expect.any(String),
      type: 'ConversationHandedOff',
      occurredAt: expect.any(String),
      data: {
        conversationId: 'c-1',
        reason: 'agent_cannot_help',
        summary: null,
      },
    });
  });

  it('schedules a retry when the webhook fails', async () => {
    receiver.answer('/down', 500);
    await aWebhookSubscription('/down');
    await aWebhookSubscription('/up');

    await publishHandoff();

    await vi.waitFor(() => expect(receiver.requests).toHaveLength(2), WAIT);
    expect(receiver.requests.map(({ path }) => path).sort()).toEqual([
      '/down',
      '/up',
    ]);
    const deliveries = app.get<Queue>(getQueueToken(EVENT_DELIVERIES_QUEUE));
    await vi.waitFor(
      async () => expect(await deliveries.getJobs(['delayed'])).toHaveLength(1),
      WAIT,
    );
  });
});
