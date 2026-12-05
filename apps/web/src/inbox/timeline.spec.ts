import { describe, expect, it } from 'vitest';
import type {
  ConversationMessageResponseDto,
  ConversationOwnershipResponseDto,
} from '@/api/generated/model';
import { buildTimeline } from './timeline';

const agentId = '00000000-0000-7000-8000-0000000000a1';
const now = new Date('2026-11-29T18:00:00-03:00');

function aMessage(
  author: ConversationMessageResponseDto['author'],
  sentAt: string,
): ConversationMessageResponseDto {
  return {
    id: `${author}-${sentAt}`,
    direction: author === 'contact' ? 'inbound' : 'outbound',
    author,
    content: 'Oi',
    isAudio: false,
    attachment: null,
    inReplyTo: null,
    status: author === 'contact' ? 'received' : 'sent',
    sentAt,
  };
}

const ownerships: ConversationOwnershipResponseDto[] = [
  {
    owner: { type: 'agent', agentId },
    reason: 'conversation_started',
    summary: null,
    startedAt: '2026-11-29T14:00:00-03:00',
    endedAt: '2026-11-29T14:28:00-03:00',
  },
  {
    owner: { type: 'human' },
    reason: 'human_takeover',
    summary: null,
    startedAt: '2026-11-29T14:28:00-03:00',
    endedAt: '2026-11-29T14:33:00-03:00',
  },
  {
    owner: { type: 'agent', agentId },
    reason: 'release',
    summary: null,
    startedAt: '2026-11-29T14:33:00-03:00',
    endedAt: null,
  },
];

function labelsOf(items: ReturnType<typeof buildTimeline>) {
  return items.map((item) =>
    item.kind === 'message' ? `${item.message.author}` : item.label,
  );
}

describe('buildTimeline', () => {
  it('places the takeover and the release between the messages by time', () => {
    const items = buildTimeline({
      messages: [
        aMessage('contact', '2026-11-29T14:21:00-03:00'),
        aMessage('agent', '2026-11-29T14:22:00-03:00'),
        aMessage('human', '2026-11-29T14:29:00-03:00'),
        aMessage('contact', '2026-11-29T14:32:00-03:00'),
      ],
      ownerships,
      agentNames: new Map(),
      now,
    });

    expect(labelsOf(items)).toEqual([
      'Hoje',
      'contact',
      'agent',
      'Você assumiu a conversa · 14:28',
      'human',
      'contact',
      'Você devolveu a conversa ao agente · 14:33',
    ]);
  });

  it('names the agent that owned the conversation when it wrote', () => {
    const items = buildTimeline({
      messages: [aMessage('agent', '2026-11-29T14:22:00-03:00')],
      ownerships,
      agentNames: new Map([[agentId, 'Agente de vendas']]),
      now,
    });

    expect(items.find((item) => item.kind === 'message')).toMatchObject({
      agentName: 'Agente de vendas',
    });
  });

  it('names the agent that wrote the message a contact replied to', () => {
    const items = buildTimeline({
      messages: [
        {
          ...aMessage('contact', '2026-11-29T14:40:00-03:00'),
          inReplyTo: {
            id: 'agent-photo',
            author: 'agent',
            content: 'iPhone 12 Pro Max 128gb',
            isAudio: false,
            isImage: true,
            sentAt: '2026-11-29T14:22:00-03:00',
          },
        },
      ],
      ownerships,
      agentNames: new Map([[agentId, 'Agente de vendas']]),
      now,
    });

    expect(items.find((item) => item.kind === 'message')).toMatchObject({
      inReplyToAgentName: 'Agente de vendas',
    });
  });

  it('separates the messages of each day', () => {
    const items = buildTimeline({
      messages: [
        aMessage('contact', '2026-11-28T10:00:00-03:00'),
        aMessage('contact', '2026-11-29T09:00:00-03:00'),
      ],
      ownerships: [],
      agentNames: new Map(),
      now,
    });

    expect(labelsOf(items)).toEqual(['Ontem', 'contact', 'Hoje', 'contact']);
  });
});
