import { Module } from '@nestjs/common';
import { EventPublisherModule } from '../../shared/events/event-publisher.module.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { CheckAutomaticSending } from './application/check-automatic-sending.use-case.js';
import { CheckSendingGuards } from './application/check-sending-guards.use-case.js';
import { GetSendingGuardSettings } from './application/get-sending-guard-settings.use-case.js';
import { GetSendingGuardStatus } from './application/get-sending-guard-status.use-case.js';
import { SendingGuardSettingsPort } from './application/sending-guard-settings.port.js';
import { UpdateSendingGuardSettings } from './application/update-sending-guard-settings.use-case.js';
import { SendingGuardSettingsRepository } from './infrastructure/sending-guard-settings.repository.js';
import { SendingGuardSettingsController } from './interface/sending-guard-settings.controller.js';

@Module({
  imports: [ConversationsModule, EventPublisherModule],
  controllers: [SendingGuardSettingsController],
  providers: [
    GetSendingGuardSettings,
    GetSendingGuardStatus,
    UpdateSendingGuardSettings,
    CheckAutomaticSending,
    CheckSendingGuards,
    {
      provide: SendingGuardSettingsPort,
      useClass: SendingGuardSettingsRepository,
    },
  ],
  exports: [CheckAutomaticSending, CheckSendingGuards, GetSendingGuardSettings],
})
export class SendingGuardsModule {}
