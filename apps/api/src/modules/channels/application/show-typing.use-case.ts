import { Injectable, Logger } from '@nestjs/common';
import type { ShowTypingJob } from '../../conversations/application/message-delivery.port.js';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { ChannelConnectionNotFoundError } from '../domain/channel-connection-not-found.error.js';
import { ConnectionCredentialNotFoundError } from '../domain/connection-credential-not-found.error.js';
import { ChannelConnectionPort } from './channel-connection.port.js';
import { ChannelConnector } from './channel-connector.port.js';

@Injectable()
export class ShowTypingInChannel {
  private readonly logger = new Logger(ShowTypingInChannel.name);

  constructor(
    private readonly connections: ChannelConnectionPort,
    private readonly findCredential: FindCredential,
    private readonly connector: ChannelConnector,
  ) {}

  async execute(typing: ShowTypingJob): Promise<void> {
    if (!this.connector.showTyping) return;

    const connection = await this.connections.findById(
      typing.businessId,
      typing.channelConnectionId,
    );
    if (!connection) {
      throw new ChannelConnectionNotFoundError(typing.channelConnectionId);
    }
    const credential = await this.findCredential.execute({
      businessId: typing.businessId,
      credentialId: connection.credentialId,
      type: this.connector.credentialType,
    });
    if (!credential) {
      throw new ConnectionCredentialNotFoundError(connection.credentialId);
    }
    await this.connector.showTyping(connection, credential, {
      address: typing.contactAddress,
      durationMs: typing.durationMs,
    });
    this.logger.debug('typing shown', {
      connectionId: connection.id,
      durationMs: typing.durationMs,
    });
  }
}
