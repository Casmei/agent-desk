import { Injectable } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import type { EventSubscriptionChanges } from '../domain/event-subscription.entity.js';
import { EventSubscriptionNotFoundError } from '../domain/event-subscription-not-found.error.js';
import { ensureHeaderCredential } from './create-event-subscription.use-case.js';
import {
  type EventSubscriptionOutput,
  EventSubscriptionPort,
  toEventSubscriptionOutput,
} from './event-subscription.port.js';

export interface UpdateEventSubscriptionInput extends EventSubscriptionChanges {
  businessId: string;
  subscriptionId: string;
}

/** Also turns the subscription on and off (REQ-EV-04). */
@Injectable()
export class UpdateEventSubscription {
  constructor(
    private readonly subscriptions: EventSubscriptionPort,
    private readonly findCredential: FindCredential,
  ) {}

  async execute({
    businessId,
    subscriptionId,
    ...changes
  }: UpdateEventSubscriptionInput): Promise<EventSubscriptionOutput> {
    const subscription = await this.subscriptions.findById(
      businessId,
      subscriptionId,
    );
    if (!subscription) throw new EventSubscriptionNotFoundError(subscriptionId);
    const updated = subscription.update(changes);
    if (changes.credentialId) {
      await ensureHeaderCredential(
        this.findCredential,
        businessId,
        changes.credentialId,
      );
    }

    await this.subscriptions.save(updated);
    return toEventSubscriptionOutput(updated);
  }
}
