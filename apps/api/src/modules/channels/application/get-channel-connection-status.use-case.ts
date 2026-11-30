import { Injectable } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { ChannelConnectionNotFoundError } from '../domain/channel-connection-not-found.error.js';
import { ConnectionCredentialNotFoundError } from '../domain/connection-credential-not-found.error.js';
import type { ChannelConnectionStatus } from '../domain/channel-connection-status.js';
import { ChannelConnectionPort } from './channel-connection.port.js';
import { ChannelConnector } from './channel-connector.port.js';

@Injectable()
export class GetChannelConnectionStatus {
  constructor(
    private readonly connections: ChannelConnectionPort,
    private readonly findCredential: FindCredential,
    private readonly connector: ChannelConnector,
  ) {}

  async execute({
    businessId,
    connectionId,
  }: {
    businessId: string;
    connectionId: string;
  }): Promise<{ status: ChannelConnectionStatus }> {
    const connection = await this.connections.findById(
      businessId,
      connectionId,
    );
    if (!connection) throw new ChannelConnectionNotFoundError(connectionId);

    const credential = await this.findCredential.execute({
      businessId,
      credentialId: connection.credentialId,
      type: this.connector.credentialType,
    });
    if (!credential) {
      throw new ConnectionCredentialNotFoundError(connection.credentialId);
    }

    return { status: await this.connector.statusOf(connection, credential) };
  }
}
