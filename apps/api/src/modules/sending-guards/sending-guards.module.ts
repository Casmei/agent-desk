import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { CheckAutomaticSending } from './application/check-automatic-sending.use-case.js';
import { GetSendingGuardSettings } from './application/get-sending-guard-settings.use-case.js';
import { SendingGuardSettingsPort } from './application/sending-guard-settings.port.js';
import { UpdateSendingGuardSettings } from './application/update-sending-guard-settings.use-case.js';
import { SendingGuardSettingsRepository } from './infrastructure/sending-guard-settings.repository.js';
import { SendingGuardSettingsController } from './interface/sending-guard-settings.controller.js';

@Module({
  imports: [ConversationsModule],
  controllers: [SendingGuardSettingsController],
  providers: [
    GetSendingGuardSettings,
    UpdateSendingGuardSettings,
    CheckAutomaticSending,
    {
      provide: SendingGuardSettingsPort,
      useClass: SendingGuardSettingsRepository,
    },
  ],
  exports: [CheckAutomaticSending],
})
export class SendingGuardsModule {}
