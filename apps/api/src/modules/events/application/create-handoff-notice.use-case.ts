import { Injectable } from '@nestjs/common';
import { EventSubscription } from '../domain/event-subscription.entity.js';
import { EventSubscriptionPort } from './event-subscription.port.js';

/** Every business comes with the handoff notice (REQ-EV-05), on and waiting for a notification number. */
@Injectable()
export class CreateHandoffNotice {
  constructor(private readonly subscriptions: EventSubscriptionPort) {}

  async execute({ businessId }: { businessId: string }): Promise<void> {
    await this.subscriptions.save(EventSubscription.handoffNotice(businessId));
  }
}
