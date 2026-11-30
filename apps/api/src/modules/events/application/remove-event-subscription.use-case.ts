import { Injectable } from '@nestjs/common';
import { EventSubscriptionNotFoundError } from '../domain/event-subscription-not-found.error.js';
import { EventSubscriptionPort } from './event-subscription.port.js';

@Injectable()
export class RemoveEventSubscription {
  constructor(private readonly subscriptions: EventSubscriptionPort) {}

  async execute({
    businessId,
    subscriptionId,
  }: {
    businessId: string;
    subscriptionId: string;
  }): Promise<void> {
    const subscription = await this.subscriptions.findById(
      businessId,
      subscriptionId,
    );
    if (!subscription) throw new EventSubscriptionNotFoundError(subscriptionId);
    subscription.ensureRemovable();

    await this.subscriptions.remove(businessId, subscriptionId);
  }
}
