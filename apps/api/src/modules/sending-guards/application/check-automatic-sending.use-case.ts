import { Injectable, Logger } from '@nestjs/common';
import { CountAgentMessagesSince } from '../../conversations/application/count-agent-messages-since.use-case.js';
import { GetConversationDestination } from '../../conversations/application/get-conversation-destination.use-case.js';
import { SendingGuardSettings } from '../domain/sending-guard-settings.entity.js';
import { startOfDayIn } from '../domain/start-of-day.js';
import { SendingGuardSettingsPort } from './sending-guard-settings.port.js';

export type AutomaticSendingCheck =
  'allowed' | 'paused' | 'daily_limit_reached';

@Injectable()
export class CheckAutomaticSending {
  private readonly logger = new Logger(CheckAutomaticSending.name);

  constructor(
    private readonly settings: SendingGuardSettingsPort,
    private readonly getConversationDestination: GetConversationDestination,
    private readonly countAgentMessagesSince: CountAgentMessagesSince,
  ) {}

  async execute({
    conversationId,
  }: {
    conversationId: string;
  }): Promise<AutomaticSendingCheck> {
    const { channelConnectionId } =
      await this.getConversationDestination.execute({ conversationId });
    const check = await this.check(channelConnectionId);
    if (check !== 'allowed') {
      this.logger.warn('automatic sending blocked', {
        connectionId: channelConnectionId,
        conversationId,
        reason: check,
      });
    }
    return check;
  }

  private async check(
    channelConnectionId: string,
  ): Promise<AutomaticSendingCheck> {
    const guards =
      (await this.settings.findByChannelConnection(channelConnectionId)) ??
      SendingGuardSettings.defaults(channelConnectionId);
    if (guards.automaticSendingPaused) return 'paused';

    const sentToday = await this.countAgentMessagesSince.execute({
      channelConnectionId,
      since: startOfDayIn(guards.timeZone, new Date()),
    });
    return sentToday >= guards.dailyLimit ? 'daily_limit_reached' : 'allowed';
  }
}
