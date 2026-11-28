import { Injectable } from '@nestjs/common';
import { type MessageDelivery, MessagePort } from './message.port.js';

@Injectable()
export class GetMessageDelivery {
  constructor(private readonly messages: MessagePort) {}

  execute({
    messageId,
  }: {
    messageId: string;
  }): Promise<MessageDelivery | null> {
    return this.messages.findDelivery(messageId);
  }
}
