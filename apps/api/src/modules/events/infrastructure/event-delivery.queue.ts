import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import {
  DELIVER_EVENT_JOB,
  EVENT_DELIVERIES_QUEUE,
  type EventDeliveryJob,
  EventDeliveryPort,
} from '../application/event-delivery.port.js';

@Injectable()
export class EventDeliveryQueue implements EventDeliveryPort {
  constructor(
    @InjectQueue(EVENT_DELIVERIES_QUEUE) private readonly queue: Queue,
  ) {}

  async schedule(job: EventDeliveryJob): Promise<void> {
    // About 2.5 minutes in all: enough for a short outage of an outside system (ADR 0032).
    await this.queue.add(DELIVER_EVENT_JOB, job, {
      attempts: 5,
      backoff: { type: 'exponential', delay: 10_000 },
      removeOnComplete: true,
    });
  }
}
