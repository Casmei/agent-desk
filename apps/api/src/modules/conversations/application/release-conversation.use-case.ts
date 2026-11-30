import { Injectable, Logger } from '@nestjs/common';
import type { ConversationOwner } from '../domain/conversation.entity.js';
import { ConversationNeverHadAgentError } from '../domain/conversation-never-had-agent.error.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ConversationPort } from './conversation.port.js';

export interface ReleasedConversation {
  conversationId: string;
  owner: ConversationOwner;
  /** False when the agent already owned the conversation and nothing changed. */
  released: boolean;
}

/** Release (REQ-CV-05): the human hands the conversation back to the last agent that owned it. */
@Injectable()
export class ReleaseConversation {
  private readonly logger = new Logger(ReleaseConversation.name);

  constructor(private readonly conversations: ConversationPort) {}

  async execute({
    businessId,
    conversationId,
  }: {
    businessId: string;
    conversationId: string;
  }): Promise<ReleasedConversation> {
    const conversation = await this.conversations.findById(
      businessId,
      conversationId,
    );
    if (!conversation) throw new ConversationNotFoundError(conversationId);
    if (conversation.owner.type === 'agent') {
      return { conversationId, owner: conversation.owner, released: false };
    }

    const agentId = await this.conversations.lastAgentOf(
      businessId,
      conversationId,
    );
    if (!agentId) throw new ConversationNeverHadAgentError(conversationId);

    const owner: ConversationOwner = { type: 'agent', agentId };
    await this.conversations.changeOwner(
      businessId,
      conversationId,
      owner,
      'release',
    );
    this.logger.log('conversation released', {
      connectionId: conversation.channelConnectionId,
      conversationId,
      agentId,
    });
    return { conversationId, owner, released: true };
  }
}
