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

export type EventSubscriptionOutput = Pick<
  EventSubscription,
  | 'id'
  | 'eventType'
  | 'action'
  | 'url'
  | 'credentialId'
  | 'enabled'
  | 'createdAt'
  | 'updatedAt'
>;

export function toEventSubscriptionOutput(
  subscription: EventSubscription,
): EventSubscriptionOutput {
  return {
    id: subscription.id,
    eventType: subscription.eventType,
    action: subscription.action,
    url: subscription.url,
    credentialId: subscription.credentialId,
    enabled: subscription.enabled,
    createdAt: subscription.createdAt,
    updatedAt: subscription.updatedAt,
  };
}
