import { Injectable } from '@nestjs/common';
import { ChannelConnectionPort } from './channel-connection.port.js';
import {
  type ChannelConnectionOutput,
  toChannelConnectionOutput,
} from './register-channel-connection.use-case.js';

@Injectable()
export class ListChannelConnections {
  constructor(private readonly connections: ChannelConnectionPort) {}

  async execute({
    businessId,
  }: {
    businessId: string;
  }): Promise<ChannelConnectionOutput[]> {
    const connections = await this.connections.list(businessId);
    return connections.map(toChannelConnectionOutput);
  }
}
