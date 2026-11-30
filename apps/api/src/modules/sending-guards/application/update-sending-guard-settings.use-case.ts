import { Injectable } from '@nestjs/common';
import {
  SendingGuardSettings,
  type SendingGuardSettingsChanges,
} from '../domain/sending-guard-settings.entity.js';
import {
  type SendingGuardSettingsOutput,
  toSendingGuardSettingsOutput,
} from './get-sending-guard-settings.use-case.js';
import { SendingGuardSettingsPort } from './sending-guard-settings.port.js';

export interface UpdateSendingGuardSettingsInput extends SendingGuardSettingsChanges {
  businessId: string;
  channelConnectionId: string;
}

@Injectable()
export class UpdateSendingGuardSettings {
  constructor(private readonly settings: SendingGuardSettingsPort) {}

  async execute({
    businessId,
    channelConnectionId,
    ...changes
  }: UpdateSendingGuardSettingsInput): Promise<SendingGuardSettingsOutput> {
    const stored =
      (await this.settings.findByChannelConnection(
        businessId,
        channelConnectionId,
      )) ?? SendingGuardSettings.defaults({ businessId, channelConnectionId });
    const updated = stored.update(changes);
    await this.settings.save(updated);
    return toSendingGuardSettingsOutput(updated);
  }
}
