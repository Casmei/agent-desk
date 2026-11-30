import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GetConversationOwner } from '../../conversations/application/get-conversation-owner.use-case.js';
import type { ListContactMessages } from '../../conversations/application/list-contact-messages.use-case.js';
import type { SendConversationMessage } from '../../conversations/application/send-conversation-message.use-case.js';
import type { ShowTyping } from '../../conversations/application/show-typing.use-case.js';
import type { CheckAutomaticSending } from '../../sending-guards/application/check-automatic-sending.use-case.js';
import type { ReplyPart } from '../domain/reply-parts.js';
import { DeliverAgentReply } from './deliver-agent-reply.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const conversationId = '00000000-0000-7000-8000-0000000000c1';
const reply = 'Temos sim! Qual tamanho?';
const text = (value: string): ReplyPart => ({ type: 'text', text: value });

const batchUntil = new Date(1795800000_000);

type Owner = Awaited<ReturnType<GetConversationOwner['execute']>>;

function deliverWith(
  /** One owner per check, in order; the last one repeats. */
  owners: Owner | Owner[],
  newMessageArrives: boolean | 'after the first part' = false,
  sending: 'allowed' | 'paused' | 'daily_limit_reached' = 'allowed',
) {
  const steps: string[] = [];
  const ownerQueue = Array.isArray(owners) ? [...owners] : [owners];
  let sentParts = 0;
  const checkAutomaticSending = {
    execute: async () => {
      steps.push(`guards ${sending}`);
      return sending;
    },
  } as unknown as CheckAutomaticSending;
  const listContactMessages = {
    execute: async () => {
      steps.push('new messages checked');
      const arrived =
        newMessageArrives === 'after the first part'
          ? sentParts > 0
          : newMessageArrives;
      return arrived
        ? [
            {
              id: 'm9',
              content: 'Na verdade, quero a verde',
              sentAt: new Date(),
            },
          ]
        : [];
    },
  } as unknown as ListContactMessages;
  const showTyping = {
    execute: async ({ durationMs }: { durationMs: number }) => {
      steps.push(`typing ${durationMs}`);
    },
  } as unknown as ShowTyping;
  const getConversationOwner = {
    execute: async () => {
      steps.push('owner checked');
      return ownerQueue.length > 1 ? ownerQueue.shift() : ownerQueue[0];
    },
  } as unknown as GetConversationOwner;
  const sendConversationMessage = {
    execute: async ({
      text,
      author,
      image,
    }: {
      text: string;
      author: string;
      image?: { url: string };
    }) => {
      sentParts++;
      steps.push(
        image
          ? `sent image ${image.url} by ${author}: ${text}`
          : `sent by ${author}: ${text}`,
      );
    },
  } as unknown as SendConversationMessage;
  return {
    deliver: new DeliverAgentReply(
      checkAutomaticSending,
      showTyping,
      listContactMessages,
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

    const delivering = deliver.execute({
      businessId,
      conversationId,
      parts: [text(reply)],
      interruptibleAfter: batchUntil,
    });
    await vi.advanceTimersByTimeAsync(999);
    expect(steps).toEqual(['guards allowed', 'typing 1000']);
    await vi.advanceTimersByTimeAsync(1);

    expect(await delivering).toBe('sent');
    expect(steps).toEqual([
      'guards allowed',
      'typing 1000',
      'new messages checked',
      'owner checked',
      `sent by agent: ${reply}`,
    ]);
  });

  it('sends each part as its own message, typing and checking the owner before each one', async () => {
    const { deliver, steps } = deliverWith({
      type: 'agent',
      agentId: 'agent-id',
    });

    const delivering = deliver.execute({
      businessId,
      conversationId,
      parts: [text('Temos sim!'), text('Qual tamanho?')],
      interruptibleAfter: batchUntil,
    });
    await vi.advanceTimersByTimeAsync(2000);

    expect(await delivering).toBe('sent');
    expect(steps).toEqual([
      'guards allowed',
      'typing 1000',
      'new messages checked',
      'owner checked',
      'sent by agent: Temos sim!',
      'typing 1000',
      'owner checked',
      'sent by agent: Qual tamanho?',
    ]);
  });

  it('sends an image part as an image with its caption, typing before it', async () => {
    const { deliver, steps } = deliverWith({
      type: 'agent',
      agentId: 'agent-id',
    });

    const delivering = deliver.execute({
      businessId,
      conversationId,
      parts: [
        {
          type: 'image',
          url: 'https://fotos.loja.com/realme-c71.jpeg',
          caption: 'Realme C71',
        },
      ],
      interruptibleAfter: batchUntil,
    });
    await vi.advanceTimersByTimeAsync(1000);

    expect(await delivering).toBe('sent');
    expect(steps).toEqual([
      'guards allowed',
      'typing 1000',
      'new messages checked',
      'owner checked',
      'sent image https://fotos.loja.com/realme-c71.jpeg by agent: Realme C71',
    ]);
  });

  it('finishes the sequence when the contact writes after the first part was sent', async () => {
    const { deliver, steps } = deliverWith(
      { type: 'agent', agentId: 'agent-id' },
      'after the first part',
    );

    const delivering = deliver.execute({
      businessId,
      conversationId,
      parts: [text('Temos sim!'), text('Qual tamanho?')],
      interruptibleAfter: batchUntil,
    });
    await vi.advanceTimersByTimeAsync(2000);

    expect(await delivering).toBe('sent');
    expect(steps).toContain('sent by agent: Qual tamanho?');
  });

  it('stops the remaining parts when a human takes the conversation mid-sequence', async () => {
    const { deliver, steps } = deliverWith([
      { type: 'agent', agentId: 'agent-id' },
      { type: 'human' },
    ]);

    const delivering = deliver.execute({
      businessId,
      conversationId,
      parts: [text('Temos sim!'), text('Qual tamanho?'), text('E a cor?')],
      interruptibleAfter: batchUntil,
    });
    await vi.advanceTimersByTimeAsync(3000);

    expect(await delivering).toBe('sent');
    expect(steps.filter((step) => step.startsWith('sent'))).toEqual([
      'sent by agent: Temos sim!',
    ]);
  });

  it('does not send when a human took the conversation during the wait', async () => {
    const { deliver, steps } = deliverWith({ type: 'human' });

    const delivering = deliver.execute({
      businessId,
      conversationId,
      parts: [text(reply)],
      interruptibleAfter: batchUntil,
    });
    await vi.advanceTimersByTimeAsync(1000);

    expect(await delivering).toBe('owner_is_human');
    expect(steps).toEqual([
      'guards allowed',
      'typing 1000',
      'new messages checked',
      'owner checked',
    ]);
  });

  it('does not send when the contact wrote again during the wait', async () => {
    const { deliver, steps } = deliverWith(
      { type: 'agent', agentId: 'agent-id' },
      true,
    );

    const delivering = deliver.execute({
      businessId,
      conversationId,
      parts: [text(reply)],
      interruptibleAfter: batchUntil,
    });
    await vi.advanceTimersByTimeAsync(1000);

    expect(await delivering).toBe('superseded');
    expect(steps).toEqual([
      'guards allowed',
      'typing 1000',
      'new messages checked',
    ]);
  });

  it('sends anyway when the run can no longer be interrupted', async () => {
    const { deliver, steps } = deliverWith(
      { type: 'agent', agentId: 'agent-id' },
      true,
    );

    const delivering = deliver.execute({
      businessId,
      conversationId,
      parts: [text(reply)],
      interruptibleAfter: null,
    });
    await vi.advanceTimersByTimeAsync(1000);

    expect(await delivering).toBe('sent');
    expect(steps).not.toContain('new messages checked');
  });

  it('neither types nor sends while the automatic sending is paused', async () => {
    const { deliver, steps } = deliverWith(
      { type: 'agent', agentId: 'agent-id' },
      false,
      'paused',
    );

    expect(
      await deliver.execute({
        businessId,
        conversationId,
        parts: [text(reply)],
        interruptibleAfter: batchUntil,
      }),
    ).toBe('sending_paused');
    expect(steps).toEqual(['guards paused']);
  });

  it('neither types nor sends once the daily limit is reached', async () => {
    const { deliver, steps } = deliverWith(
      { type: 'agent', agentId: 'agent-id' },
      false,
      'daily_limit_reached',
    );

    expect(
      await deliver.execute({
        businessId,
        conversationId,
        parts: [text(reply)],
        interruptibleAfter: batchUntil,
      }),
    ).toBe('daily_limit_reached');
    expect(steps).toEqual(['guards daily_limit_reached']);
  });
});
