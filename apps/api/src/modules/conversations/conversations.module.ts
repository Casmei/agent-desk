import { Module } from '@nestjs/common';
import { ContactPort } from './application/contact.port.js';
import { ConversationPort } from './application/conversation.port.js';
import { RecordInboundMessage } from './application/record-inbound-message.use-case.js';
import { ContactRepository } from './infrastructure/contact.repository.js';
import { ConversationRepository } from './infrastructure/conversation.repository.js';

@Module({
  providers: [
    RecordInboundMessage,
    { provide: ContactPort, useClass: ContactRepository },
    { provide: ConversationPort, useClass: ConversationRepository },
  ],
  exports: [RecordInboundMessage],
})
export class ConversationsModule {}
