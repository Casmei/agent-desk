import { Injectable } from '@nestjs/common';
import { CountAgentMessagesSince } from '../../conversations/application/count-agent-messages-since.use-case.js';
import { startOfDayIn } from '../../../shared/time/start-of-day.js';
import {
  GetSendingGuardSettings,
  type SendingGuardSettingsOutput,
} from './get-sending-guard-settings.use-case.js';

export type SendingGuardStatusOutput = SendingGuardSettingsOutput & {
  /** Automatic messages the connection sent since local midnight. */
  sentToday: number;
};

/** The settings of the sending guards and how much of the daily limit is used. */
@Injectable()
export class GetSendingGuardStatus {
  constructor(
    private readonly getSendingGuardSettings: GetSendingGuardSettings,
    private readonly countAgentMessagesSince: CountAgentMessagesSince,
  ) {}

  async execute(input: {
    businessId: string;
    channelConnectionId: string;
  }): Promise<SendingGuardStatusOutput> {
    const settings = await this.getSendingGuardSettings.execute(input);
    const sentToday = await this.countAgentMessagesSince.execute({
      ...input,
      since: startOfDayIn(settings.timeZone, new Date()),
    });
    return { ...settings, sentToday };
  }
}
