export class CredentialNotFoundError extends Error {
  constructor(readonly credentialId: string) {
    super('Credential not found');
    this.name = 'CredentialNotFoundError';
  }
}
