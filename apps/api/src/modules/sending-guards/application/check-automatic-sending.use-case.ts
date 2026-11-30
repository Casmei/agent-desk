import { Injectable, Logger } from '@nestjs/common';
import { CountAgentMessagesSince } from '../../conversations/application/count-agent-messages-since.use-case.js';
import { GetConversationDestination } from '../../conversations/application/get-conversation-destination.use-case.js';
import { HandOffConversation } from '../../conversations/application/hand-off-conversation.use-case.js';
import { EventPublisher } from '../../../shared/events/event-publisher.port.js';
import { SendingGuardSettings } from '../domain/sending-guard-settings.entity.js';
import { startOfDayIn } from '../domain/start-of-day.js';
import { SendingGuardSettingsPort } from './sending-guard-settings.port.js';

export type AutomaticSendingCheck =
  'allowed' | 'paused' | 'daily_limit_reached';

/** At the daily limit it also emits SendingLimitReached and hands the conversation over (REQ-SG-03). */
@Injectable()
export class CheckAutomaticSending {
  private readonly logger = new Logger(CheckAutomaticSending.name);

  constructor(
    private readonly settings: SendingGuardSettingsPort,
    private readonly getConversationDestination: GetConversationDestination,
    private readonly countAgentMessagesSince: CountAgentMessagesSince,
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
    const guards =
      (await this.settings.findByChannelConnection(
        businessId,
        channelConnectionId,
      )) ?? SendingGuardSettings.defaults({ businessId, channelConnectionId });
    const check = await this.check(guards);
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
        data: {
          channelConnectionId,
          conversationId,
          dailyLimit: guards.dailyLimit,
        },
      });
      await this.handOffConversation.execute({
        businessId,
        conversationId,
        reason: 'daily_limit_reached',
        summary: null,
      });
    }
    return check;
  }

  private async check(
    guards: SendingGuardSettings,
  ): Promise<AutomaticSendingCheck> {
    if (guards.automaticSendingPaused) return 'paused';

    const sentToday = await this.countAgentMessagesSince.execute({
      businessId: guards.businessId,
      channelConnectionId: guards.channelConnectionId,
      since: startOfDayIn(guards.timeZone, new Date()),
    });
    return sentToday >= guards.dailyLimit ? 'daily_limit_reached' : 'allowed';
  }
}
