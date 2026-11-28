import { Injectable } from '@nestjs/common';
import { ChannelConnectionNotFoundError } from '../domain/channel-connection-not-found.error.js';
import type { ChannelConnectionStatus } from '../domain/channel-connection-status.js';
import { ChannelConnectionPort } from './channel-connection.port.js';
import { ChannelConnector } from './channel-connector.port.js';

@Injectable()
export class GetChannelConnectionStatus {
  constructor(
    private readonly connections: ChannelConnectionPort,
    private readonly connector: ChannelConnector,
  ) {}

  async execute({
    connectionId,
  }: {
    connectionId: string;
  }): Promise<{ status: ChannelConnectionStatus }> {
    const connection = await this.connections.findById(connectionId);
    if (!connection) throw new ChannelConnectionNotFoundError(connectionId);

    return { status: await this.connector.statusOf(connection) };
  }
}
