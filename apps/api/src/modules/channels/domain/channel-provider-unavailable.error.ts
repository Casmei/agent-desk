export class ChannelProviderUnavailableError extends Error {
  constructor(
    readonly connectionId: string,
    cause: unknown,
  ) {
    super('Channel provider unavailable', { cause });
    this.name = 'ChannelProviderUnavailableError';
  }
}
