export class LlmProviderKeyMissingError extends Error {
  constructor(readonly provider: string) {
    super('No key is registered for the model provider');
    this.name = 'LlmProviderKeyMissingError';
  }
}
