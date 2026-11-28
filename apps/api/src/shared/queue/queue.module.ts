import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { env } from '../config/env.js';

@Module({
  imports: [BullModule.forRoot({ connection: { url: env.REDIS_URL } })],
})
export class QueueModule {}
