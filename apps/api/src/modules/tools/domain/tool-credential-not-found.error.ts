export class ToolCredentialNotFoundError extends Error {
  constructor(readonly credentialId: string) {
    super('Credential not found for the tool');
    this.name = 'ToolCredentialNotFoundError';
  }
}
