import type { DomainEventType } from '../../../shared/events/event-publisher.port.js';
import type { EventSubscription } from '../domain/event-subscription.entity.js';

export abstract class EventSubscriptionPort {
  abstract list(businessId: string): Promise<EventSubscription[]>;
  /** The subscriptions that run when the event happens. */
  abstract listEnabled(
    businessId: string,
    eventType: DomainEventType,
  ): Promise<EventSubscription[]>;
  abstract findById(
    businessId: string,
    id: string,
  ): Promise<EventSubscription | null>;
  /** Inserts or updates. */
  abstract save(subscription: EventSubscription): Promise<void>;
  abstract remove(businessId: string, id: string): Promise<void>;
}

/** The API shape: the settings of each action flattened, null where the action has no such setting. */
export interface EventSubscriptionOutput {
  id: string;
  eventType: EventSubscription['eventType'];
  action: EventSubscription['action'];
  url: string | null;
  credentialId: string | null;
  address: string | null;
  textTemplate: string | null;
  system: boolean;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toEventSubscriptionOutput(
  subscription: EventSubscription,
): EventSubscriptionOutput {
  const { settings } = subscription;
  const webhook = settings.action === 'webhook' ? settings : null;
  const channelMessage =
    settings.action === 'send_channel_message' ? settings : null;
  return {
    id: subscription.id,
    eventType: subscription.eventType,
    action: subscription.action,
    url: webhook?.url ?? null,
    credentialId: webhook?.credentialId ?? null,
    address: channelMessage?.address ?? null,
    textTemplate: channelMessage?.textTemplate ?? null,
    system: subscription.system,
    enabled: subscription.enabled,
    createdAt: subscription.createdAt,
    updatedAt: subscription.updatedAt,
  };
}
