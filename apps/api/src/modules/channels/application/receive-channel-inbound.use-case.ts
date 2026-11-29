import { Injectable, Logger } from '@nestjs/common';
import { FindAgentForNewConversations } from '../../agent/application/find-agent-for-new-conversations.use-case.js';
import { OpenDebounceWindow } from '../../agent/application/open-debounce-window.use-case.js';
import { RecognizeEcho } from '../../conversations/application/recognize-echo.use-case.js';
import { RecordInboundMessage } from '../../conversations/application/record-inbound-message.use-case.js';
import { discardReasonOf } from '../domain/inbound-discard-reason.js';
import { ChannelConnector } from './channel-connector.port.js';

@Injectable()
export class ReceiveChannelInbound {
  private readonly logger = new Logger(ReceiveChannelInbound.name);

  constructor(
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
      const isEcho = await this.recognizeEcho.execute({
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
        connectionId,
        contactAddress: inbound.contactAddress,
        contactDetails: inbound.contactDetails,
        externalId: inbound.externalId,
        content: inbound.content,
        sentAt: inbound.sentAt,
        author: 'human',
        ownerOfNewConversation: { type: 'human' },
      });
      return;
    }

    if (inbound.kind === 'contact_message') {
      const agent = await this.findAgentForNewConversations.execute();
      const recorded = await this.recordInboundMessage.execute({
        connectionId,
        contactAddress: inbound.contactAddress,
        contactDetails: inbound.contactDetails,
        externalId: inbound.externalId,
        content: inbound.content,
        sentAt: inbound.sentAt,
        author: 'contact',
        ownerOfNewConversation: agent
          ? { type: 'agent', agentId: agent.agentId }
          : { type: 'human' },
      });
      if (recorded.isNew && recorded.ownerType === 'agent') {
        await this.openDebounceWindow.execute({
          conversationId: recorded.conversationId,
        });
      }
    }
  }
}
