import { Injectable } from '@nestjs/common';
import { GetConversationOwner } from '../../conversations/application/get-conversation-owner.use-case.js';
import { SendConversationMessage } from '../../conversations/application/send-conversation-message.use-case.js';
import { ShowTyping } from '../../conversations/application/show-typing.use-case.js';
import { typingDelayMs } from '../domain/typing-simulation.js';

export type AgentReplyDelivered = 'sent' | 'owner_is_human';

@Injectable()
export class DeliverAgentReply {
  constructor(
    private readonly showTyping: ShowTyping,
    private readonly getConversationOwner: GetConversationOwner,
    private readonly sendConversationMessage: SendConversationMessage,
  ) {}

  async execute({
    conversationId,
    text,
  }: {
    conversationId: string;
    text: string;
  }): Promise<AgentReplyDelivered> {
    const delay = typingDelayMs(text);
    await this.showTyping.execute({ conversationId, durationMs: delay });
    await new Promise((resolve) => setTimeout(resolve, delay));

    // A human may have taken the conversation while the agent was "typing" (REQ-AG-08).
    const owner = await this.getConversationOwner.execute({ conversationId });
    if (owner.type !== 'agent') return 'owner_is_human';

    await this.sendConversationMessage.execute({
      conversationId,
      author: 'agent',
      text,
    });
    return 'sent';
  }
}
