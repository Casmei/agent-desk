export const DOMAIN_EVENTS_QUEUE = 'domain-events';

export const DOMAIN_EVENT_TYPES = [
  'MessageReceived',
  'ConversationHandedOff',
  'ConversationTakenOver',
  'SpendingLimitReached',
  'SendingLimitReached',
  'MessageBlocked',
  'AgentRunFailed',
] as const;

export type DomainEventType = (typeof DOMAIN_EVENT_TYPES)[number];

/** A fact of the domain, as it travels through the queue to the subscriptions (ADR 0032). */
export interface DomainEvent {
  /** The same in every retry, so whoever receives the event can drop duplicates. */
  id: string;
  businessId: string;
  type: DomainEventType;
  /** ISO 8601. */
  occurredAt: string;
  data: Record<string, unknown>;
}

export type NewDomainEvent = Pick<DomainEvent, 'businessId' | 'type' | 'data'>;

/** How a module announces a fact; the events module delivers it to the subscriptions. */
export abstract class EventPublisher {
  abstract publish(event: NewDomainEvent): Promise<void>;
}
