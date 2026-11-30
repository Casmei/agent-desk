import type { INestApplication } from '@nestjs/common';
import { BullModule, getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import type { Queue } from 'bullmq';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { QueueModule } from '../../../shared/queue/queue.module.js';
import { DEBOUNCE_WINDOW_QUEUE } from '../application/debounce-window.port.js';
import { DebounceWindowQueue } from './debounce-window.queue.js';

describe('DebounceWindowQueue', () => {
  let app: INestApplication;
  let window: DebounceWindowQueue;
  let queue: Queue;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        QueueModule,
        BullModule.registerQueue({ name: DEBOUNCE_WINDOW_QUEUE }),
      ],
      providers: [DebounceWindowQueue],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    window = app.get(DebounceWindowQueue);
    queue = app.get(getQueueToken(DEBOUNCE_WINDOW_QUEUE));
  });

  beforeEach(async () => {
    await queue.obliterate({ force: true });
  });

  afterAll(async () => {
    await queue.obliterate({ force: true });
    await app.close();
  });

  it('closes the window 8 s after it opens', async () => {
    await window.open({
      businessId: 'business-1',
      conversationId: 'conversation-1',
    });

    const [job, ...others] = await queue.getJobs(['delayed']);
    expect(others).toHaveLength(0);
    expect(job).toMatchObject({
      name: 'close-debounce-window',
      data: { businessId: 'business-1', conversationId: 'conversation-1' },
      delay: 8000,
    });
  });

  it('restarts the window of the same conversation instead of opening another', async () => {
    await window.open({
      businessId: 'business-1',
      conversationId: 'conversation-1',
    });
    const [first] = await queue.getJobs(['delayed']);

    await window.open({
      businessId: 'business-1',
      conversationId: 'conversation-1',
    });
    await window.open({
      businessId: 'business-1',
      conversationId: 'conversation-1',
    });

    const jobs = await queue.getJobs(['delayed']);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.timestamp).toBeGreaterThanOrEqual(first?.timestamp ?? 0);
    expect(jobs[0]?.id).not.toBe(first?.id);
  });

  it('keeps separate windows for different conversations', async () => {
    await window.open({
      businessId: 'business-1',
      conversationId: 'conversation-1',
    });
    await window.open({
      businessId: 'business-1',
      conversationId: 'conversation-2',
    });

    expect(await queue.getJobs(['delayed'])).toHaveLength(2);
  });
});
