export class ConnectionCredentialNotFoundError extends Error {
  constructor(readonly credentialId: string) {
    super('Credential not found for the connector');
    this.name = 'ConnectionCredentialNotFoundError';
  }
}
