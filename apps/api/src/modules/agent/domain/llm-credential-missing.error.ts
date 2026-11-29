export class LlmCredentialMissingError extends Error {
  constructor(readonly agentId: string) {
    super('The agent has no credential for the model provider');
    this.name = 'LlmCredentialMissingError';
  }
}
