export class SystemSubscriptionRemovalError extends Error {
  constructor(readonly subscriptionId: string) {
    super('A system subscription can be turned off, not removed');
    this.name = 'SystemSubscriptionRemovalError';
  }
}
