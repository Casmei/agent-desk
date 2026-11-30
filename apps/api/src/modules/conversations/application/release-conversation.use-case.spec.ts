import { describe, expect, it } from 'vitest';
import {
  Conversation,
  type ConversationOwner,
} from '../domain/conversation.entity.js';
import { ConversationNeverHadAgentError } from '../domain/conversation-never-had-agent.error.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import type { ConversationPort } from './conversation.port.js';
import { ReleaseConversation } from './release-conversation.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const agentId = '00000000-0000-7000-8000-0000000000a1';

function releaseWith({
  owner,
  lastAgentId = agentId,
}: {
  owner: ConversationOwner | null;
  lastAgentId?: string | null;
}) {
  const conversation =
    owner &&
    Conversation.start({
      businessId,
      channelConnectionId: 'connection-id',
      contactId: 'contact-id',
      owner,
      lastMessageAt: new Date(),
    });
  const ownerChanges: { conversationId: string; owner: ConversationOwner }[] =
    [];
  const conversations = {
    findById: async () => conversation,
    lastAgentOf: async () => lastAgentId,
    changeOwner: async (
      _businessId: string,
      conversationId: string,
      newOwner: ConversationOwner,
    ) => {
      ownerChanges.push({ conversationId, owner: newOwner });
    },
  } as unknown as ConversationPort;
  return {
    release: new ReleaseConversation(conversations),
    conversationId: conversation?.id ?? 'unknown-id',
    ownerChanges,
  };
}

describe('ReleaseConversation', () => {
  it('hands the conversation of a human back to the last agent that owned it', async () => {
    const { release, conversationId, ownerChanges } = releaseWith({
      owner: { type: 'human' },
    });

    const released = await release.execute({ businessId, conversationId });

    expect(ownerChanges).toEqual([
      { conversationId, owner: { type: 'agent', agentId } },
    ]);
    expect(released).toEqual({
      conversationId,
      owner: { type: 'agent', agentId },
      released: true,
    });
  });

  it('changes nothing when the agent already owns the conversation', async () => {
    const { release, conversationId, ownerChanges } = releaseWith({
      owner: { type: 'agent', agentId },
    });

    const released = await release.execute({ businessId, conversationId });

    expect(ownerChanges).toEqual([]);
    expect(released).toEqual({
      conversationId,
      owner: { type: 'agent', agentId },
      released: false,
    });
  });

  it('refuses a conversation that never had an agent', async () => {
    const { release, conversationId } = releaseWith({
      owner: { type: 'human' },
      lastAgentId: null,
    });

    await expect(
      release.execute({ businessId, conversationId }),
    ).rejects.toBeInstanceOf(ConversationNeverHadAgentError);
  });

  it('refuses an unknown conversation', async () => {
    const { release } = releaseWith({ owner: null });

    await expect(
      release.execute({ businessId, conversationId: 'unknown-id' }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });
});
