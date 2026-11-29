import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import {
  CLOSE_DEBOUNCE_WINDOW_JOB,
  type CloseDebounceWindowJob,
  DEBOUNCE_WINDOW_QUEUE,
  DebounceWindowPort,
} from '../application/debounce-window.port.js';
import { DEBOUNCE_WINDOW_MS } from '../domain/debounce-window.js';

@Injectable()
export class DebounceWindowQueue implements DebounceWindowPort {
  constructor(
    @InjectQueue(DEBOUNCE_WINDOW_QUEUE) private readonly queue: Queue,
  ) {}

  async open(conversationId: string): Promise<void> {
    const job: CloseDebounceWindowJob = { conversationId };
    // BullMQ debounce mode: a new add for the same id replaces the delayed job and restarts the delay.
    await this.queue.add(CLOSE_DEBOUNCE_WINDOW_JOB, job, {
      delay: DEBOUNCE_WINDOW_MS,
      deduplication: {
        id: conversationId,
        ttl: DEBOUNCE_WINDOW_MS,
        extend: true,
        replace: true,
      },
      removeOnComplete: true,
    });
  }
}
