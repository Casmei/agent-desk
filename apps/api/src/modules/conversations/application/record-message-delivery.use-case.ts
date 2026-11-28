import { Injectable } from '@nestjs/common';
import { type DeliveryOutcome, MessagePort } from './message.port.js';

@Injectable()
export class RecordMessageDelivery {
  constructor(private readonly messages: MessagePort) {}

  execute({
    messageId,
    outcome,
  }: {
    messageId: string;
    outcome: DeliveryOutcome;
  }): Promise<void> {
    return this.messages.recordDelivery(messageId, outcome);
  }
}
