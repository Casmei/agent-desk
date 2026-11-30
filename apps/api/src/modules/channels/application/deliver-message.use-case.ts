import { Injectable, Logger } from '@nestjs/common';
import { GetMessageDelivery } from '../../conversations/application/get-message-delivery.use-case.js';
import { RecordMessageDelivery } from '../../conversations/application/record-message-delivery.use-case.js';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { ChannelConnectionNotFoundError } from '../domain/channel-connection-not-found.error.js';
import { ConnectionCredentialNotFoundError } from '../domain/connection-credential-not-found.error.js';
import { ChannelConnectionPort } from './channel-connection.port.js';
import { ChannelConnector } from './channel-connector.port.js';

@Injectable()
export class DeliverMessage {
  private readonly logger = new Logger(DeliverMessage.name);

  constructor(
    private readonly getMessageDelivery: GetMessageDelivery,
    private readonly recordMessageDelivery: RecordMessageDelivery,
    private readonly connections: ChannelConnectionPort,
    private readonly findCredential: FindCredential,
    private readonly connector: ChannelConnector,
  ) {}

  async execute({
    businessId,
    messageId,
  }: {
    businessId: string;
    messageId: string;
  }): Promise<void> {
    const delivery = await this.getMessageDelivery.execute({
      businessId,
      messageId,
    });
    // A retry after a successful send finds the message already sent.
    if (delivery?.status !== 'pending') return;

    const connection = await this.connections.findById(
      businessId,
      delivery.channelConnectionId,
    );
    if (!connection) {
      throw new ChannelConnectionNotFoundError(delivery.channelConnectionId);
    }

    const credential = await this.findCredential.execute({
      businessId,
      credentialId: connection.credentialId,
      type: this.connector.credentialType,
    });
    if (!credential) {
      throw new ConnectionCredentialNotFoundError(connection.credentialId);
    }

    const { externalId } = delivery.image
      ? await this.connector.sendImage(connection, credential, {
          address: delivery.contactAddress,
          url: delivery.image.url,
          caption: delivery.text,
        })
      : await this.connector.sendText(connection, credential, {
          address: delivery.contactAddress,
          text: delivery.text,
        });
    await this.recordMessageDelivery.execute({
      businessId,
      messageId,
      outcome: { status: 'sent', externalId },
    });
    this.logger.log('message delivered', {
      businessId,
      connectionId: connection.id,
      messageId,
    });
  }
}
