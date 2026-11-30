import { Injectable } from '@nestjs/common';
import type { MessageContent } from '../domain/message.entity.js';
import { MessagePort } from './message.port.js';

export interface RecognizeEchoInput {
  businessId: string;
  channelConnectionId: string;
  contactAddress: string;
  externalId: string;
  content: MessageContent;
}

/** Tells whether an own message is the echo of a message the system sent (REQ-CV-04). */
@Injectable()
export class RecognizeEcho {
  constructor(private readonly messages: MessagePort) {}

  async execute(input: RecognizeEchoInput): Promise<boolean> {
    if (
      await this.messages.hasExternalId(
        input.businessId,
        input.channelConnectionId,
        input.externalId,
      )
    ) {
      return true;
    }
    // The echo may arrive before the delivery records the external id; while
    // the message is pending, the same text to the same contact is its echo.
    if (input.content.type !== 'text') return false;
    return this.messages.hasPendingOutbound({
      businessId: input.businessId,
      channelConnectionId: input.channelConnectionId,
      contactAddress: input.contactAddress,
      text: input.content.text,
    });
  }
}
