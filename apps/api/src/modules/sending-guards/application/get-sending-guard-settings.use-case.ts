import { Injectable } from '@nestjs/common';
import { SendingGuardSettings } from '../domain/sending-guard-settings.entity.js';
import { SendingGuardSettingsPort } from './sending-guard-settings.port.js';

export type SendingGuardSettingsOutput = Pick<
  SendingGuardSettings,
  'channelConnectionId' | 'automaticSendingPaused' | 'dailyLimit' | 'timeZone'
>;

export function toSendingGuardSettingsOutput(
  settings: SendingGuardSettings,
): SendingGuardSettingsOutput {
  return {
    channelConnectionId: settings.channelConnectionId,
    automaticSendingPaused: settings.automaticSendingPaused,
    dailyLimit: settings.dailyLimit,
    timeZone: settings.timeZone,
  };
}

@Injectable()
export class GetSendingGuardSettings {
  constructor(private readonly settings: SendingGuardSettingsPort) {}

  async execute(input: {
    businessId: string;
    channelConnectionId: string;
  }): Promise<SendingGuardSettingsOutput> {
    const stored = await this.settings.findByChannelConnection(
      input.businessId,
      input.channelConnectionId,
    );
    return toSendingGuardSettingsOutput(
      stored ?? SendingGuardSettings.defaults(input),
    );
  }
}
