import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import {
  DOMAIN_EVENTS_QUEUE,
  type DomainEvent,
} from '../../../shared/events/event-publisher.port.js';
import { ScheduleEventDeliveries } from '../application/schedule-event-deliveries.use-case.js';

@Processor(DOMAIN_EVENTS_QUEUE)
export class DomainEventsConsumer extends WorkerHost {
  constructor(
    private readonly scheduleEventDeliveries: ScheduleEventDeliveries,
  ) {
    super();
  }

  async process(job: Job<DomainEvent>): Promise<void> {
    await this.scheduleEventDeliveries.execute(job.data);
  }
}
