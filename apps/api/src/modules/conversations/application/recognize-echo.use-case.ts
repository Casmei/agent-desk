import { Injectable } from '@nestjs/common';
import { MessagePort } from './message.port.js';

/** Tells whether an own message is the echo of a message the system sent (REQ-CV-04). */
@Injectable()
export class RecognizeEcho {
  constructor(private readonly messages: MessagePort) {}

  execute({
    channelConnectionId,
    externalId,
  }: {
    channelConnectionId: string;
    externalId: string;
  }): Promise<boolean> {
    return this.messages.hasExternalId(channelConnectionId, externalId);
  }
}
