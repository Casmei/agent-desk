import { randomUUIDv7 } from 'node:crypto';
import type { DomainEventType } from '../../../shared/events/event-publisher.port.js';

export const SUBSCRIPTION_ACTIONS = ['webhook'] as const;

export type SubscriptionAction = (typeof SUBSCRIPTION_ACTIONS)[number];

export interface EventSubscriptionProps {
  id: string;
  businessId: string;
  eventType: DomainEventType;
  action: SubscriptionAction;
  url: string;
  /** An http_header credential sent with every POST. */
  credentialId: string | null;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewEventSubscription {
  businessId: string;
  eventType: DomainEventType;
  action: SubscriptionAction;
  url: string;
  credentialId?: string | undefined;
  enabled?: boolean | undefined;
}

// The event and the action are fixed: another event takes another subscription.
export interface EventSubscriptionChanges {
  url?: string | undefined;
  credentialId?: string | undefined;
  enabled?: boolean | undefined;
}

/** EventSubscription: "when event X happens, run action Y". */
export class EventSubscription {
  readonly id: string;
  readonly businessId: string;
  readonly eventType: DomainEventType;
  readonly action: SubscriptionAction;
  readonly url: string;
  readonly credentialId: string | null;
  readonly enabled: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: EventSubscriptionProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.eventType = props.eventType;
    this.action = props.action;
    this.url = props.url;
    this.credentialId = props.credentialId;
    this.enabled = props.enabled;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(input: NewEventSubscription): EventSubscription {
    const now = new Date();
    return new EventSubscription({
      id: randomUUIDv7(),
      businessId: input.businessId,
      eventType: input.eventType,
      action: input.action,
      url: input.url,
      credentialId: input.credentialId ?? null,
      enabled: input.enabled ?? true,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(changes: EventSubscriptionChanges): EventSubscription {
    return new EventSubscription({
      id: this.id,
      businessId: this.businessId,
      eventType: this.eventType,
      action: this.action,
      url: changes.url ?? this.url,
      credentialId: changes.credentialId ?? this.credentialId,
      enabled: changes.enabled ?? this.enabled,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }
}
