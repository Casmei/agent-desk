import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { env } from '../../shared/config/env.js';
import { EventPublisherModule } from '../../shared/events/event-publisher.module.js';
import { AttachmentStoragePort } from './application/attachment-storage.port.js';
import { ContactPort } from './application/contact.port.js';
import { ConversationPort } from './application/conversation.port.js';
import {
  MESSAGE_DELIVERY_QUEUE,
  MessageDeliveryPort,
} from './application/message-delivery.port.js';
import { MessagePort } from './application/message.port.js';
import { GetConversationOwner } from './application/get-conversation-owner.use-case.js';
import { ListConversationHistory } from './application/list-conversation-history.use-case.js';
import { CountAgentMessagesSince } from './application/count-agent-messages-since.use-case.js';
import { GetConversationDestination } from './application/get-conversation-destination.use-case.js';
import { GetConversationContact } from './application/get-conversation-contact.use-case.js';
import { ShowTyping } from './application/show-typing.use-case.js';
import { ListConversations } from './application/list-conversations.use-case.js';
import { GetConversation } from './application/get-conversation.use-case.js';
import { GetConversationInsights } from './application/get-conversation-insights.use-case.js';
import { ListConversationMessages } from './application/list-conversation-messages.use-case.js';
import { ListConversationOwnerships } from './application/list-conversation-ownerships.use-case.js';
import { ListContactMessages } from './application/list-contact-messages.use-case.js';
import { GetMessageDelivery } from './application/get-message-delivery.use-case.js';
import { RecordInboundMessage } from './application/record-inbound-message.use-case.js';
import { RecognizeEcho } from './application/recognize-echo.use-case.js';
import { TakeOverConversation } from './application/take-over-conversation.use-case.js';
import { HandOffConversation } from './application/hand-off-conversation.use-case.js';
import { MarkConversationRead } from './application/mark-conversation-read.use-case.js';
import { ReleaseConversation } from './application/release-conversation.use-case.js';
import { RecordMessageDelivery } from './application/record-message-delivery.use-case.js';
import { SendConversationMessage } from './application/send-conversation-message.use-case.js';
import { SendMessageToAddress } from './application/send-message-to-address.use-case.js';
import { ContactRepository } from './infrastructure/contact.repository.js';
import { ConversationRepository } from './infrastructure/conversation.repository.js';
import { MessageDeliveryQueue } from './infrastructure/message-delivery.queue.js';
import { MessageRepository } from './infrastructure/message.repository.js';
import { S3AttachmentStorage } from './infrastructure/s3-attachment.storage.js';
import { ConversationMessagesController } from './interface/conversation-messages.controller.js';
import { ConversationOwnerController } from './interface/conversation-owner.controller.js';
import { ConversationsController } from './interface/conversations.controller.js';

@Module({
  imports: [
    BullModule.registerQueue({ name: MESSAGE_DELIVERY_QUEUE }),
    EventPublisherModule,
  ],
  controllers: [
    ConversationsController,
    ConversationMessagesController,
    ConversationOwnerController,
  ],
  providers: [
    RecordInboundMessage,
    RecognizeEcho,
    ReleaseConversation,
    TakeOverConversation,
    HandOffConversation,
    MarkConversationRead,
    GetConversationInsights,
    SendConversationMessage,
    SendMessageToAddress,
    ListConversations,
    GetConversation,
    ListConversationMessages,
    ListConversationOwnerships,
    GetMessageDelivery,
    RecordMessageDelivery,
    GetConversationOwner,
    ListContactMessages,
    ListConversationHistory,
    ShowTyping,
    GetConversationDestination,
    GetConversationContact,
    CountAgentMessagesSince,
    { provide: ContactPort, useClass: ContactRepository },
    { provide: ConversationPort, useClass: ConversationRepository },
    { provide: MessagePort, useClass: MessageRepository },
    { provide: MessageDeliveryPort, useClass: MessageDeliveryQueue },
    {
      provide: AttachmentStoragePort,
      useFactory: () =>
        new S3AttachmentStorage({
          endpoint: env.S3_ENDPOINT,
          region: env.S3_REGION,
          bucket: env.S3_BUCKET,
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        }),
    },
  ],
  exports: [
    RecordInboundMessage,
    HandOffConversation,
    RecognizeEcho,
    GetMessageDelivery,
    RecordMessageDelivery,
    GetConversationOwner,
    ListContactMessages,
    ListConversationHistory,
    ShowTyping,
    SendConversationMessage,
    SendMessageToAddress,
    GetConversationDestination,
    GetConversationContact,
    CountAgentMessagesSince,
  ],
})
export class ConversationsModule {}
