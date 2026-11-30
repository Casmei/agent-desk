import { Injectable } from '@nestjs/common';
import { type MessageDelivery, MessagePort } from './message.port.js';

@Injectable()
export class GetMessageDelivery {
  constructor(private readonly messages: MessagePort) {}

  execute({
    businessId,
    messageId,
  }: {
    businessId: string;
    messageId: string;
  }): Promise<MessageDelivery | null> {
    return this.messages.findDelivery(businessId, messageId);
  }
}
