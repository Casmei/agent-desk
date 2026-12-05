import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AgentModule } from './modules/agent/agent.module.js';
import { BusinessesModule } from './modules/businesses/businesses.module.js';
import { ContentGuardModule } from './modules/content-guard/content-guard.module.js';
import { ChannelsModule } from './modules/channels/channels.module.js';
import { EventsModule } from './modules/events/events.module.js';
import { SendingGuardsModule } from './modules/sending-guards/sending-guards.module.js';
import { ToolsModule } from './modules/tools/tools.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { AuthModule } from './shared/auth/auth.module.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { HealthModule } from './shared/health/health.module.js';
import { QueueModule } from './shared/queue/queue.module.js';
import { RedisModule } from './shared/redis/redis.module.js';
import { SecretEncryptionModule } from './shared/secret-encryption/secret-encryption.module.js';

@Module({
  imports: [
    AuthModule,
    DatabaseModule,
    RedisModule,
    QueueModule,
    SecretEncryptionModule,
    HealthModule,
    BusinessesModule,
    UsersModule,
    ChannelsModule,
    SendingGuardsModule,
    ContentGuardModule,
    AgentModule,
    ToolsModule,
    EventsModule,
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
