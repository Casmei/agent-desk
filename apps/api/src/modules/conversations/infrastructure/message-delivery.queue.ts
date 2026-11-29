import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import {
  DELIVER_MESSAGE_JOB,
  MESSAGE_DELIVERY_QUEUE,
  type MessageDeliveryJob,
  MessageDeliveryPort,
  SHOW_TYPING_JOB,
  type ShowTypingJob,
} from '../application/message-delivery.port.js';

@Injectable()
export class MessageDeliveryQueue implements MessageDeliveryPort {
  constructor(
    @InjectQueue(MESSAGE_DELIVERY_QUEUE) private readonly queue: Queue,
  ) {}

  async schedule(job: MessageDeliveryJob): Promise<void> {
    await this.queue.add(DELIVER_MESSAGE_JOB, job, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: true,
    });
  }

  async showTyping(job: ShowTypingJob): Promise<void> {
    await this.queue.add(SHOW_TYPING_JOB, job, {
      attempts: 1,
      removeOnComplete: true,
      removeOnFail: true,
    });
  }
}
