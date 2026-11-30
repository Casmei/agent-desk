import { Injectable, Logger } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import type { EventSubscription } from '../domain/event-subscription.entity.js';
import type { EventDeliveryJob } from './event-delivery.port.js';
import { EventSubscriptionPort } from './event-subscription.port.js';
import { WebhookCaller } from './webhook-caller.port.js';

/** Runs one subscription for one event; a failure throws so the queue tries again. */
@Injectable()
export class DeliverEvent {
  private readonly logger = new Logger(DeliverEvent.name);

  constructor(
    private readonly subscriptions: EventSubscriptionPort,
    private readonly findCredential: FindCredential,
    private readonly webhooks: WebhookCaller,
  ) {}

  async execute({ subscriptionId, event }: EventDeliveryJob): Promise<void> {
    const subscription = await this.subscriptions.findById(
      event.businessId,
      subscriptionId,
    );
    // Removed after the event was spread: nobody wants it anymore.
    if (!subscription) return;

    const response = await this.webhooks.post({
      url: subscription.url,
      headers: await this.headersOf(subscription),
      body: {
        id: event.id,
        type: event.type,
        occurredAt: event.occurredAt,
        data: event.data,
      },
    });
    if (!response.ok) throw new Error(response.error);

    this.logger.log('event delivered', {
      businessId: event.businessId,
      eventId: event.id,
      eventType: event.type,
      subscriptionId,
    });
  }

  private async headersOf(
    subscription: EventSubscription,
  ): Promise<Record<string, string>> {
    if (!subscription.credentialId) return {};
    const credential = await this.findCredential.execute({
      businessId: subscription.businessId,
      credentialId: subscription.credentialId,
      type: 'http_header',
    });
    if (!credential) return {};
    const { headerName } = credential.settings as { headerName: string };
    return { [headerName]: credential.secrets.headerValue ?? '' };
  }
}
