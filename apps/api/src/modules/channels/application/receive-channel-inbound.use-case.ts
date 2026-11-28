import { Injectable, Logger } from '@nestjs/common';
import { RecordInboundMessage } from '../../conversations/application/record-inbound-message.use-case.js';
import { discardReasonOf } from '../domain/inbound-discard-reason.js';
import { ChannelConnector } from './channel-connector.port.js';

@Injectable()
export class ReceiveChannelInbound {
  private readonly logger = new Logger(ReceiveChannelInbound.name);

  constructor(
    private readonly connector: ChannelConnector,
    private readonly recordInboundMessage: RecordInboundMessage,
  ) {}

  async execute({
    connectionId,
    payload,
  }: {
    connectionId: string;
    payload: unknown;
  }): Promise<void> {
    const inbound = this.connector.normalizeInbound(payload);

    const reason = discardReasonOf(inbound);
    if (reason) {
      this.logger.log('channel inbound discarded', { connectionId, reason });
      return;
    }

    this.logger.log('channel inbound received', {
      connectionId,
      kind: inbound.kind,
    });

    if (inbound.kind === 'contact_message') {
      await this.recordInboundMessage.execute({
        connectionId,
        contactAddress: inbound.contactAddress,
        contactDetails: inbound.contactDetails,
      });
    }
  }
}
