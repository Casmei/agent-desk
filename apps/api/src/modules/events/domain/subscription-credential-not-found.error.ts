export class SubscriptionCredentialNotFoundError extends Error {
  constructor(readonly credentialId: string) {
    super('Credential not found for the event subscription');
    this.name = 'SubscriptionCredentialNotFoundError';
  }
}
