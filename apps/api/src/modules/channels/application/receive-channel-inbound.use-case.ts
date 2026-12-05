import { Injectable, Logger } from '@nestjs/common';
import { FindAgentForNewConversations } from '../../agent/application/find-agent-for-new-conversations.use-case.js';
import { OpenDebounceWindow } from '../../agent/application/open-debounce-window.use-case.js';
import { RecognizeEcho } from '../../conversations/application/recognize-echo.use-case.js';
import { RecordInboundMessage } from '../../conversations/application/record-inbound-message.use-case.js';
import type { ChannelInbound } from '../domain/channel-inbound.js';
import { discardReasonOf } from '../domain/inbound-discard-reason.js';
import { ChannelConnectionPort } from './channel-connection.port.js';
import { ChannelConnector } from './channel-connector.port.js';

@Injectable()
export class ReceiveChannelInbound {
  private readonly logger = new Logger(ReceiveChannelInbound.name);

  constructor(
    private readonly connections: ChannelConnectionPort,
    private readonly connector: ChannelConnector,
    private readonly recordInboundMessage: RecordInboundMessage,
    private readonly findAgentForNewConversations: FindAgentForNewConversations,
    private readonly openDebounceWindow: OpenDebounceWindow,
    private readonly recognizeEcho: RecognizeEcho,
  ) {}

  async execute({
    connectionId,
    payload,
  }: {
    connectionId: string;
    payload: unknown;
  }): Promise<void> {
    // The webhook guard already found the connection; it disappears only if removed in between.
    const connection = await this.connections.findForWebhook(connectionId);
    if (!connection) return;
    const { businessId } = connection;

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
    this.logger.debug('channel inbound normalized', {
      connectionId,
      kind: inbound.kind,
      hasAlternativeAddress:
        'contactAlternativeAddress' in inbound &&
        inbound.contactAlternativeAddress !== undefined,
    });

    if (inbound.kind === 'own_message') {
      await this.receiveOwnMessage(businessId, connectionId, inbound);
    } else if (inbound.kind === 'contact_message') {
      await this.receiveContactMessage(businessId, connectionId, inbound);
    }
  }

  private async receiveOwnMessage(
    businessId: string,
    connectionId: string,
    inbound: Extract<ChannelInbound, { kind: 'own_message' }>,
  ): Promise<void> {
    const isEcho = await this.recognizeEcho.execute({
      businessId,
      channelConnectionId: connectionId,
      contactAddress: inbound.contactAddress,
      externalId: inbound.externalId,
      content: inbound.content,
    });
    if (isEcho) {
      this.logger.log('own message is an echo', { connectionId });
      return;
    }
    await this.recordInboundMessage.execute({
      businessId,
      connectionId,
      contactAddress: inbound.contactAddress,
      contactDetails: inbound.contactDetails,
      externalId: inbound.externalId,
      content: inbound.content,
      inReplyToExternalId: inbound.inReplyToExternalId,
      sentAt: inbound.sentAt,
      author: 'human',
      ownerOfNewConversation: { type: 'human' },
    });
  }

  private async receiveContactMessage(
    businessId: string,
    connectionId: string,
    inbound: Extract<ChannelInbound, { kind: 'contact_message' }>,
  ): Promise<void> {
    const agent = await this.findAgentForNewConversations.execute({
      businessId,
    });
    const recorded = await this.recordInboundMessage.execute({
      businessId,
      connectionId,
      contactAddress: inbound.contactAddress,
      contactDetails: inbound.contactDetails,
      externalId: inbound.externalId,
      content: inbound.content,
      inReplyToExternalId: inbound.inReplyToExternalId,
      sentAt: inbound.sentAt,
      author: 'contact',
      ownerOfNewConversation: agent
        ? { type: 'agent', agentId: agent.agentId }
        : { type: 'human' },
    });
    if (recorded.isNew && recorded.ownerType === 'agent') {
      await this.openDebounceWindow.execute({
        businessId,
        conversationId: recorded.conversationId,
      });
    }
  }
}
