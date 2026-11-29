import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AgentModule } from './modules/agent/agent.module.js';
import { ChannelsModule } from './modules/channels/channels.module.js';
import { SendingGuardsModule } from './modules/sending-guards/sending-guards.module.js';
import { ToolsModule } from './modules/tools/tools.module.js';
import { AdminTokenModule } from './shared/admin-token/admin-token.module.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { HealthModule } from './shared/health/health.module.js';
import { QueueModule } from './shared/queue/queue.module.js';
import { RedisModule } from './shared/redis/redis.module.js';
import { SecretEncryptionModule } from './shared/secret-encryption/secret-encryption.module.js';

@Module({
  imports: [
    AdminTokenModule,
    DatabaseModule,
    RedisModule,
    QueueModule,
    SecretEncryptionModule,
    HealthModule,
    ChannelsModule,
    SendingGuardsModule,
    AgentModule,
    ToolsModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    },
  ],
})
export class AppModule {}
