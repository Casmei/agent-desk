import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AgentModule } from '../agent/agent.module.js';
import { MESSAGE_DELIVERY_QUEUE } from '../conversations/application/message-delivery.port.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { CredentialsModule } from '../credentials/credentials.module.js';
import { ChannelConnectionPort } from './application/channel-connection.port.js';
import { ChannelConnector } from './application/channel-connector.port.js';
import { DeliverMessage } from './application/deliver-message.use-case.js';
import { GetChannelConnectionStatus } from './application/get-channel-connection-status.use-case.js';
import { ListChannelConnections } from './application/list-channel-connections.use-case.js';
import { ShowTypingInChannel } from './application/show-typing.use-case.js';
import { ReceiveChannelInbound } from './application/receive-channel-inbound.use-case.js';
import { RegisterChannelConnection } from './application/register-channel-connection.use-case.js';
import { VerifyWebhookToken } from './application/verify-webhook-token.use-case.js';
import { ChannelConnectionRepository } from './infrastructure/channel-connection.repository.js';
import { EvolutionConnector } from './infrastructure/evolution/evolution.connector.js';
import { ChannelConnectionsController } from './interface/channel-connections.controller.js';
import { MessageDeliveryConsumer } from './interface/message-delivery.consumer.js';
import { WebhookTokenGuard } from './interface/webhook-token.guard.js';
import { WebhooksController } from './interface/webhooks.controller.js';

@Module({
  imports: [
    ConversationsModule,
    AgentModule,
    CredentialsModule,
    BullModule.registerQueue({ name: MESSAGE_DELIVERY_QUEUE }),
  ],
  controllers: [ChannelConnectionsController, WebhooksController],
  providers: [
    RegisterChannelConnection,
    ListChannelConnections,
    GetChannelConnectionStatus,
    VerifyWebhookToken,
    ReceiveChannelInbound,
    DeliverMessage,
    ShowTypingInChannel,
    MessageDeliveryConsumer,
    WebhookTokenGuard,
    { provide: ChannelConnectionPort, useClass: ChannelConnectionRepository },
    { provide: ChannelConnector, useClass: EvolutionConnector },
  ],
})
export class ChannelsModule {}
