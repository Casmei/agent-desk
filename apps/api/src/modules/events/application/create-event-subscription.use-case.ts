import { Injectable, Logger } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import {
  EventSubscription,
  type NewEventSubscription,
} from '../domain/event-subscription.entity.js';
import { SubscriptionCredentialNotFoundError } from '../domain/subscription-credential-not-found.error.js';
import {
  type EventSubscriptionOutput,
  EventSubscriptionPort,
  toEventSubscriptionOutput,
} from './event-subscription.port.js';

@Injectable()
export class CreateEventSubscription {
  private readonly logger = new Logger(CreateEventSubscription.name);

  constructor(
    private readonly subscriptions: EventSubscriptionPort,
    private readonly findCredential: FindCredential,
  ) {}

  async execute(input: NewEventSubscription): Promise<EventSubscriptionOutput> {
    const subscription = EventSubscription.create(input);
    const { settings } = subscription;
    if (settings.action === 'webhook' && settings.credentialId) {
      await ensureHeaderCredential(
        this.findCredential,
        subscription.businessId,
        settings.credentialId,
      );
    }

    await this.subscriptions.save(subscription);
    this.logger.log('event subscription created', {
      businessId: subscription.businessId,
      subscriptionId: subscription.id,
      eventType: subscription.eventType,
    });
    return toEventSubscriptionOutput(subscription);
  }
}

export async function ensureHeaderCredential(
  findCredential: FindCredential,
  businessId: string,
  credentialId: string,
): Promise<void> {
  const credential = await findCredential.execute({
    businessId,
    credentialId,
    type: 'http_header',
  });
  if (!credential) throw new SubscriptionCredentialNotFoundError(credentialId);
}
