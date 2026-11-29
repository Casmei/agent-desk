import { Injectable, Logger } from '@nestjs/common';
import { FindAgentForNewConversations } from '../../agent/application/find-agent-for-new-conversations.use-case.js';
import { OpenDebounceWindow } from '../../agent/application/open-debounce-window.use-case.js';
import { RecordInboundMessage } from '../../conversations/application/record-inbound-message.use-case.js';
import type { ChannelInbound } from '../domain/channel-inbound.js';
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

    if (inbound.kind !== 'contact_message') return;

    await this.recordContactMessage(connectionId, inbound);
  }

  private async recordContactMessage(
    connectionId: string,
    inbound: Extract<ChannelInbound, { kind: 'contact_message' }>,
  ): Promise<void> {
    const agent = await this.findAgentForNewConversations.execute();
    const recorded = await this.recordInboundMessage.execute({
      connectionId,
      contactAddress: inbound.contactAddress,
      contactDetails: inbound.contactDetails,
      externalId: inbound.externalId,
      content: inbound.content,
      sentAt: inbound.sentAt,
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
