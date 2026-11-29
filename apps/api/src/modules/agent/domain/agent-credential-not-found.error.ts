export class AgentCredentialNotFoundError extends Error {
  constructor(readonly credentialId: string) {
    super('Credential not found for the model provider');
    this.name = 'AgentCredentialNotFoundError';
  }
}
