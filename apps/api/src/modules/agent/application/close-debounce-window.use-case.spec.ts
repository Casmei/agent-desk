import { describe, expect, it } from 'vitest';
import type { GetConversationOwner } from '../../conversations/application/get-conversation-owner.use-case.js';
import { CloseDebounceWindow } from './close-debounce-window.use-case.js';

function closeWith(
  owner: Awaited<ReturnType<GetConversationOwner['execute']>>,
) {
  const getConversationOwner = {
    execute: async () => owner,
  } as unknown as GetConversationOwner;
  return new CloseDebounceWindow(getConversationOwner);
}

describe('CloseDebounceWindow', () => {
  it('lets the agent run when the agent still owns the conversation', async () => {
    const close = closeWith({ type: 'agent', agentId: 'agent-id' });

    expect(await close.execute({ conversationId: 'conversation-id' })).toEqual({
      outcome: 'agent_run_due',
      agentId: 'agent-id',
    });
  });

  it('does nothing when a human took the conversation in the meantime', async () => {
    const close = closeWith({ type: 'human' });

    expect(await close.execute({ conversationId: 'conversation-id' })).toEqual({
      outcome: 'owner_is_human',
    });
  });
});
