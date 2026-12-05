import { Injectable } from '@nestjs/common';
import { GetConversationOwner } from '../../conversations/application/get-conversation-owner.use-case.js';
import { ListContactMessages } from '../../conversations/application/list-contact-messages.use-case.js';
import { SendConversationMessage } from '../../conversations/application/send-conversation-message.use-case.js';
import { ShowTyping } from '../../conversations/application/show-typing.use-case.js';
import { CheckAutomaticSending } from '../../sending-guards/application/check-automatic-sending.use-case.js';
import type { ReplyPart } from '../domain/reply-parts.js';
import { typingDelayMs } from '../domain/typing-simulation.js';

export type AgentReplyDelivered =
  | 'sent'
  | 'owner_is_human'
  | 'superseded'
  | 'sending_paused'
  | 'daily_limit_reached';

@Injectable()
export class DeliverAgentReply {
  constructor(
    private readonly checkAutomaticSending: CheckAutomaticSending,
    private readonly showTyping: ShowTyping,
    private readonly listContactMessages: ListContactMessages,
    private readonly getConversationOwner: GetConversationOwner,
    private readonly sendConversationMessage: SendConversationMessage,
  ) {}

  async execute({
    businessId,
    conversationId,
    parts,
    interruptibleAfter,
  }: {
    businessId: string;
    conversationId: string;
    /** The messages of the reply, in order. */
    parts: ReplyPart[];
    /** Contact messages sent after this moment stop the reply; null once the run can no longer be interrupted. */
    interruptibleAfter: Date | null;
  }): Promise<AgentReplyDelivered> {
    // Order of an automatic send (REQ-AG-11): sending guards, typing, then the owner right before sending.
    const sending = await this.checkAutomaticSending.execute({
      businessId,
      conversationId,
    });
    if (sending === 'paused') return 'sending_paused';
    if (sending === 'daily_limit_reached') return 'daily_limit_reached';

    for (const [index, part] of parts.entries()) {
      await this.typeBeforeSending({ businessId, conversationId, part });

      // Once the first part is out, the reply is no longer superseded: the rest still goes.
      if (index === 0 && interruptibleAfter) {
        const superseded = await this.contactSpokeSince({
          businessId,
          conversationId,
          moment: interruptibleAfter,
        });
        if (superseded) return 'superseded';
      }

      // A human may have taken the conversation while the agent was "typing" (REQ-AG-08).
      const owner = await this.getConversationOwner.execute({
        businessId,
        conversationId,
      });
      // With parts already out, the reply counts as sent; the human carries on from there.
      if (owner.type !== 'agent')
        return index === 0 ? 'owner_is_human' : 'sent';

      await this.sendConversationMessage.execute({
        businessId,
        conversationId,
        author: 'agent',
        ...(part.type === 'text'
          ? { text: part.text }
          : { text: part.caption, image: { url: part.url } }),
      });
    }
    return 'sent';
  }

  private async typeBeforeSending({
    businessId,
    conversationId,
    part,
  }: {
    businessId: string;
    conversationId: string;
    part: ReplyPart;
  }): Promise<void> {
    const delay = typingDelayMs(
      part.type === 'text' ? part.text : part.caption,
    );
    await this.showTyping.execute({
      businessId,
      conversationId,
      durationMs: delay,
    });
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  private async contactSpokeSince({
    businessId,
    conversationId,
    moment,
  }: {
    businessId: string;
    conversationId: string;
    moment: Date;
  }): Promise<boolean> {
    const newMessages = await this.listContactMessages.execute({
      businessId,
      conversationId,
      sentAfter: moment,
    });
    return newMessages.length > 0;
  }
}
