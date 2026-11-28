export class ChannelConnectionNotFoundError extends Error {
  constructor(readonly connectionId: string) {
    super('Channel connection not found');
    this.name = 'ChannelConnectionNotFoundError';
  }
}
