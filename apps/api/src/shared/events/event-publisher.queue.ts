import { randomUUIDv7 } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import {
  DOMAIN_EVENTS_QUEUE,
  type DomainEvent,
  EventPublisher,
  type NewDomainEvent,
} from './event-publisher.port.js';

export const PUBLISH_EVENT_JOB = 'publish-event';

@Injectable()
export class EventPublisherQueue implements EventPublisher {
  constructor(
    @InjectQueue(DOMAIN_EVENTS_QUEUE) private readonly queue: Queue,
  ) {}

  async publish(event: NewDomainEvent): Promise<void> {
    const published: DomainEvent = {
      id: randomUUIDv7(),
      occurredAt: new Date().toISOString(),
      ...event,
    };
    await this.queue.add(PUBLISH_EVENT_JOB, published, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: true,
    });
  }
}
