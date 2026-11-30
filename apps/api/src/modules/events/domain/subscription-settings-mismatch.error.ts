export class SubscriptionSettingsMismatchError extends Error {
  constructor(readonly action: string) {
    super(`Setting does not belong to the ${action} action`);
    this.name = 'SubscriptionSettingsMismatchError';
  }
}
