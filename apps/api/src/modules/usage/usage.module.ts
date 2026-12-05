import { Module } from '@nestjs/common';
import { EventPublisherModule } from '../../shared/events/event-publisher.module.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { SendingGuardsModule } from '../sending-guards/sending-guards.module.js';
import { CheckSpendingLimits } from './application/check-spending-limits.use-case.js';
import { GetUsageInsights } from './application/get-usage-insights.use-case.js';
import { RecordUsage } from './application/record-usage.use-case.js';
import { UsagePort } from './application/usage.port.js';
import { UsageRepository } from './infrastructure/usage.repository.js';
import { UsagesController } from './interface/usages.controller.js';

@Module({
  imports: [ConversationsModule, SendingGuardsModule, EventPublisherModule],
  controllers: [UsagesController],
  providers: [
    RecordUsage,
    GetUsageInsights,
    CheckSpendingLimits,
    { provide: UsagePort, useClass: UsageRepository },
  ],
  exports: [RecordUsage, CheckSpendingLimits],
})
export class UsageModule {}
