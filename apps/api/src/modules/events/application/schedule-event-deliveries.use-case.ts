import { Injectable, Logger } from '@nestjs/common';
import type { DomainEvent } from '../../../shared/events/event-publisher.port.js';
import { EventDeliveryPort } from './event-delivery.port.js';
import { EventSubscriptionPort } from './event-subscription.port.js';

/** Spreads a published event into one delivery per enabled subscription (REQ-EV-01). */
@Injectable()
export class ScheduleEventDeliveries {
  private readonly logger = new Logger(ScheduleEventDeliveries.name);

  constructor(
    private readonly subscriptions: EventSubscriptionPort,
    private readonly deliveries: EventDeliveryPort,
  ) {}

  async execute(event: DomainEvent): Promise<void> {
    const subscriptions = await this.subscriptions.listEnabled(
      event.businessId,
      event.type,
    );
    for (const subscription of subscriptions) {
      await this.deliveries.schedule({
        subscriptionId: subscription.id,
        event,
      });
    }
    this.logger.log('event published', {
      businessId: event.businessId,
      eventId: event.id,
      eventType: event.type,
      subscriptions: subscriptions.length,
    });
  }
}
