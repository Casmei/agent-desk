import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GetConversationOwner } from '../../conversations/application/get-conversation-owner.use-case.js';
import type { SendConversationMessage } from '../../conversations/application/send-conversation-message.use-case.js';
import type { ShowTyping } from '../../conversations/application/show-typing.use-case.js';
import { DeliverAgentReply } from './deliver-agent-reply.use-case.js';

const conversationId = '00000000-0000-7000-8000-0000000000c1';
const reply = 'Temos sim! Qual tamanho?';

function deliverWith(
  owner: Awaited<ReturnType<GetConversationOwner['execute']>>,
) {
  const steps: string[] = [];
  const showTyping = {
    execute: async ({ durationMs }: { durationMs: number }) => {
      steps.push(`typing ${durationMs}`);
    },
  } as unknown as ShowTyping;
  const getConversationOwner = {
    execute: async () => {
      steps.push('owner checked');
      return owner;
    },
  } as unknown as GetConversationOwner;
  const sendConversationMessage = {
    execute: async ({ text, author }: { text: string; author: string }) => {
      steps.push(`sent by ${author}: ${text}`);
    },
  } as unknown as SendConversationMessage;
  return {
    deliver: new DeliverAgentReply(
      showTyping,
      getConversationOwner,
      sendConversationMessage,
    ),
    steps,
  };
}

describe('DeliverAgentReply', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows typing, waits, checks the owner again and only then sends', async () => {
    const { deliver, steps } = deliverWith({
      type: 'agent',
      agentId: 'agent-id',
    });

    const delivering = deliver.execute({ conversationId, text: reply });
    await vi.advanceTimersByTimeAsync(999);
    expect(steps).toEqual(['typing 1000']);
    await vi.advanceTimersByTimeAsync(1);

    expect(await delivering).toBe('sent');
    expect(steps).toEqual([
      'typing 1000',
      'owner checked',
      `sent by agent: ${reply}`,
    ]);
  });

  it('does not send when a human took the conversation during the wait', async () => {
    const { deliver, steps } = deliverWith({ type: 'human' });

    const delivering = deliver.execute({ conversationId, text: reply });
    await vi.advanceTimersByTimeAsync(1000);

    expect(await delivering).toBe('owner_is_human');
    expect(steps).toEqual(['typing 1000', 'owner checked']);
  });
});
