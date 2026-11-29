export class ChannelConnectionNotFoundError extends Error {
  constructor(readonly channelConnectionId: string) {
    super('Channel connection not found');
    this.name = 'ChannelConnectionNotFoundError';
  }
}
