import { Module } from '@nestjs/common';
import { GetSendingGuardSettings } from './application/get-sending-guard-settings.use-case.js';
import { SendingGuardSettingsPort } from './application/sending-guard-settings.port.js';
import { UpdateSendingGuardSettings } from './application/update-sending-guard-settings.use-case.js';
import { SendingGuardSettingsRepository } from './infrastructure/sending-guard-settings.repository.js';
import { SendingGuardSettingsController } from './interface/sending-guard-settings.controller.js';

@Module({
  controllers: [SendingGuardSettingsController],
  providers: [
    GetSendingGuardSettings,
    UpdateSendingGuardSettings,
    {
      provide: SendingGuardSettingsPort,
      useClass: SendingGuardSettingsRepository,
    },
  ],
})
export class SendingGuardsModule {}
