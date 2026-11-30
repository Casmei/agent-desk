import { Injectable } from '@nestjs/common';
import { MessagePort } from './message.port.js';

@Injectable()
export class CountAgentMessagesSince {
  constructor(private readonly messages: MessagePort) {}

  /** Agent messages of the connection sent, or waiting to be sent, since `since`. */
  execute({
    businessId,
    channelConnectionId,
    since,
  }: {
    businessId: string;
    channelConnectionId: string;
    since: Date;
  }): Promise<number> {
    return this.messages.countAgentMessagesSince(
      businessId,
      channelConnectionId,
      since,
    );
  }
}
