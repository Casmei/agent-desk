import type { INestApplication } from '@nestjs/common';
import { BullModule, getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { QueueModule } from '../../../shared/queue/queue.module.js';
import { MESSAGE_DELIVERY_QUEUE } from '../application/message-delivery.port.js';
import { MessageDeliveryQueue } from './message-delivery.queue.js';

describe('MessageDeliveryQueue', () => {
  let app: INestApplication;
  let delivery: MessageDeliveryQueue;
  let queue: Queue;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        QueueModule,
        BullModule.registerQueue({ name: MESSAGE_DELIVERY_QUEUE }),
      ],
      providers: [MessageDeliveryQueue],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    delivery = app.get(MessageDeliveryQueue);
    queue = app.get(getQueueToken(MESSAGE_DELIVERY_QUEUE));
  });

  beforeEach(async () => {
    await queue.obliterate({ force: true });
  });

  afterAll(async () => {
    await queue.obliterate({ force: true });
    await app.close();
  });

  it('schedules the delivery of a message with retries', async () => {
    await delivery.schedule({
      businessId: 'business-1',
      messageId: 'message-id',
    });

    const [job, ...others] = await queue.getJobs(['waiting']);
    expect(others).toHaveLength(0);
    expect(job).toMatchObject({
      name: 'deliver-message',
      data: { businessId: 'business-1', messageId: 'message-id' },
      opts: { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    });
  });

  it('schedules showing typing to the contact once, without retries', async () => {
    await delivery.showTyping({
      businessId: 'business-1',
      channelConnectionId: 'connection-id',
      contactAddress: '100000000000001@lid',
      durationMs: 1500,
    });

    const [job] = await queue.getJobs(['waiting']);
    expect(job).toMatchObject({
      name: 'show-typing',
      data: {
        channelConnectionId: 'connection-id',
        contactAddress: '100000000000001@lid',
        durationMs: 1500,
      },
      opts: { attempts: 1 },
    });
  });
});
