export class LlmProviderUnavailableError extends Error {
  constructor(options?: ErrorOptions) {
    super('Model provider unavailable', options);
    this.name = 'LlmProviderUnavailableError';
  }
}
