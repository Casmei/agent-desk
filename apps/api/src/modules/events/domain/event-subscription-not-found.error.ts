export class EventSubscriptionNotFoundError extends Error {
  constructor(readonly subscriptionId: string) {
    super('Event subscription not found');
    this.name = 'EventSubscriptionNotFoundError';
  }
}
