import { Injectable, Logger } from '@nestjs/common';
import { GetConversationDestination } from '../../conversations/application/get-conversation-destination.use-case.js';
import { HandOffConversation } from '../../conversations/application/hand-off-conversation.use-case.js';
import { EventPublisher } from '../../../shared/events/event-publisher.port.js';
import {
  type AutomaticSendingCheck,
  CheckSendingGuards,
} from './check-sending-guards.use-case.js';

export type { AutomaticSendingCheck };

/** The guards for a reply of the agent; at the daily limit it also emits SendingLimitReached and hands the conversation over (REQ-SG-03). */
@Injectable()
export class CheckAutomaticSending {
  private readonly logger = new Logger(CheckAutomaticSending.name);

  constructor(
    private readonly getConversationDestination: GetConversationDestination,
    private readonly checkSendingGuards: CheckSendingGuards,
    private readonly handOffConversation: HandOffConversation,
    private readonly events: EventPublisher,
  ) {}

  async execute({
    businessId,
    conversationId,
  }: {
    businessId: string;
    conversationId: string;
  }): Promise<AutomaticSendingCheck> {
    const { channelConnectionId } =
      await this.getConversationDestination.execute({
        businessId,
        conversationId,
      });
    const { check, dailyLimit } = await this.checkSendingGuards.execute({
      businessId,
      channelConnectionId,
    });
    if (check !== 'allowed') {
      this.logger.warn('automatic sending blocked', {
        businessId,
        connectionId: channelConnectionId,
        conversationId,
        reason: check,
      });
    }
    if (check === 'daily_limit_reached') {
      await this.events.publish({
        businessId,
        type: 'SendingLimitReached',
        data: { channelConnectionId, conversationId, dailyLimit },
      });
      await this.handOffConversation.execute({
        businessId,
        conversationId,
        reason: 'daily_limit_reached',
        summary: DAILY_LIMIT_REACHED_SUMMARY,
      });
    }
    return check;
  }
}

/** Goes in the handoff notice, so the team knows the contact got no answer. */
const DAILY_LIMIT_REACHED_SUMMARY =
  'O limite diário de envios da conexão foi atingido e o cliente está sem resposta.';
