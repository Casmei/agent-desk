import { Injectable, Logger } from '@nestjs/common';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import {
  ChannelConnection,
  type ChannelConnectionProps,
  type NewChannelConnection,
} from '../domain/channel-connection.entity.js';
import { ConnectionCredentialNotFoundError } from '../domain/connection-credential-not-found.error.js';
import { ChannelConnectionPort } from './channel-connection.port.js';
import { ChannelConnector } from './channel-connector.port.js';

export type ChannelConnectionOutput = Omit<
  ChannelConnectionProps,
  'businessId' | 'webhookTokenHash'
>;

export interface RegisteredChannelConnection extends ChannelConnectionOutput {
  webhookToken: string;
}

@Injectable()
export class RegisterChannelConnection {
  private readonly logger = new Logger(RegisterChannelConnection.name);

  constructor(
    private readonly connections: ChannelConnectionPort,
    private readonly findCredential: FindCredential,
    private readonly connector: ChannelConnector,
  ) {}

  async execute(
    input: NewChannelConnection,
  ): Promise<RegisteredChannelConnection> {
    const credential = await this.findCredential.execute({
      businessId: input.businessId,
      credentialId: input.credentialId,
      type: this.connector.credentialType,
    });
    if (!credential) {
      throw new ConnectionCredentialNotFoundError(input.credentialId);
    }

    const { connection, webhookToken } = ChannelConnection.register(input);
    await this.connections.save(connection);
    this.logger.log('channel connection registered', {
      businessId: connection.businessId,
      connectionId: connection.id,
    });

    return { ...toChannelConnectionOutput(connection), webhookToken };
  }
}

export function toChannelConnectionOutput(
  connection: ChannelConnection,
): ChannelConnectionOutput {
  return {
    id: connection.id,
    channel: connection.channel,
    connector: connection.connector,
    connectorSettings: connection.connectorSettings,
    credentialId: connection.credentialId,
    createdAt: connection.createdAt,
    updatedAt: connection.updatedAt,
  };
}
