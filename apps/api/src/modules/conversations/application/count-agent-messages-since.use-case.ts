import { Injectable } from '@nestjs/common';
import { MessagePort } from './message.port.js';

@Injectable()
export class CountAgentMessagesSince {
  constructor(private readonly messages: MessagePort) {}

  /** Agent messages of the connection sent, or waiting to be sent, since `since`. */
  execute({
    channelConnectionId,
    since,
  }: {
    channelConnectionId: string;
    since: Date;
  }): Promise<number> {
    return this.messages.countAgentMessagesSince(channelConnectionId, since);
  }
}
