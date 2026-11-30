import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { DeliverEvent } from '../application/deliver-event.use-case.js';
import {
  EVENT_DELIVERIES_QUEUE,
  type EventDeliveryJob,
} from '../application/event-delivery.port.js';

@Processor(EVENT_DELIVERIES_QUEUE)
export class EventDeliveriesConsumer extends WorkerHost {
  private readonly logger = new Logger(EventDeliveriesConsumer.name);

  constructor(private readonly deliverEvent: DeliverEvent) {
    super();
  }

  async process(job: Job<EventDeliveryJob>): Promise<void> {
    await this.deliverEvent.execute(job.data);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<EventDeliveryJob> | undefined, error: Error) {
    if (!job) return;
    const { subscriptionId, event } = job.data;
    const fields = {
      businessId: event.businessId,
      eventId: event.id,
      eventType: event.type,
      subscriptionId,
      attempts: job.attemptsMade,
      reason: error.message,
    };
    if (job.attemptsMade < (job.opts.attempts ?? 1)) {
      this.logger.warn('event delivery failed, will retry', fields);
      return;
    }
    this.logger.error('event delivery failed', fields);
  }
}
