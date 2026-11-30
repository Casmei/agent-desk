import type { DomainEvent } from '../../../shared/events/event-publisher.port.js';

export const EVENT_DELIVERIES_QUEUE = 'event-deliveries';
export const DELIVER_EVENT_JOB = 'deliver-event';

/** One subscription to run for one event; each job has its own retries (ADR 0032). */
export interface EventDeliveryJob {
  subscriptionId: string;
  event: DomainEvent;
}

export abstract class EventDeliveryPort {
  abstract schedule(job: EventDeliveryJob): Promise<void>;
}
