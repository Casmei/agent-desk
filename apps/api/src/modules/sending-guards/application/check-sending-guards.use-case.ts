import { Injectable } from '@nestjs/common';
import { CountAgentMessagesSince } from '../../conversations/application/count-agent-messages-since.use-case.js';
import { SendingGuardSettings } from '../domain/sending-guard-settings.entity.js';
import { startOfDayIn } from '../../../shared/time/start-of-day.js';
import { SendingGuardSettingsPort } from './sending-guard-settings.port.js';

export type AutomaticSendingCheck =
  'allowed' | 'paused' | 'daily_limit_reached';

/** Whether the connection may send an automatic message now; it only answers, with no side effect. */
@Injectable()
export class CheckSendingGuards {
  constructor(
    private readonly settings: SendingGuardSettingsPort,
    private readonly countAgentMessagesSince: CountAgentMessagesSince,
  ) {}

  async execute({
    businessId,
    channelConnectionId,
  }: {
    businessId: string;
    channelConnectionId: string;
  }): Promise<{ check: AutomaticSendingCheck; dailyLimit: number }> {
    const guards =
      (await this.settings.findByChannelConnection(
        businessId,
        channelConnectionId,
      )) ?? SendingGuardSettings.defaults({ businessId, channelConnectionId });
    const { dailyLimit } = guards;
    if (guards.automaticSendingPaused) return { check: 'paused', dailyLimit };

    const sentToday = await this.countAgentMessagesSince.execute({
      businessId,
      channelConnectionId,
      since: startOfDayIn(guards.timeZone, new Date()),
    });
    return {
      check: sentToday >= dailyLimit ? 'daily_limit_reached' : 'allowed',
      dailyLimit,
    };
  }
}
