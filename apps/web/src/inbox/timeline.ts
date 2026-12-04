import type {
  ConversationMessageResponseDto,
  ConversationOwnershipResponseDto,
} from '@/api/generated/model';
import { clockTime, dayKey, dayLabel } from './labels';

export type TimelineItem =
  | { kind: 'day'; key: string; label: string }
  | {
      kind: 'message';
      key: string;
      message: ConversationMessageResponseDto;
      /** Name of the agent that owned the conversation when an agent message was sent. */
      agentName: string | null;
      /** Name of the agent that wrote the message this one replies to, when an agent wrote it. */
      inReplyToAgentName: string | null;
    }
  | { kind: 'ownership'; key: string; label: string; owner: 'human' | 'agent' };

type Entry =
  | { at: Date; message: ConversationMessageResponseDto }
  | { at: Date; ownership: ConversationOwnershipResponseDto };

/**
 * The thread as the inbox shows it: messages oldest first, a separator for
 * each day and, between them, when the human took over or handed back.
 */
export function buildTimeline({
  messages,
  ownerships,
  agentNames,
  now,
}: {
  /** Oldest first. */
  messages: ConversationMessageResponseDto[];
  /** Oldest first, as the API returns them. */
  ownerships: ConversationOwnershipResponseDto[];
  agentNames: Map<string, string>;
  now: Date;
}): TimelineItem[] {
  // The first ownership is how the conversation started, not a change of owner.
  const changes = ownerships.slice(1);
  const entries: Entry[] = [
    ...messages.map((message) => ({ at: new Date(message.sentAt), message })),
    ...changes.map((ownership) => ({
      at: new Date(ownership.startedAt),
      ownership,
    })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  const items: TimelineItem[] = [];
  let currentDay: string | null = null;
  for (const entry of entries) {
    const day = dayKey(entry.at);
    if (day !== currentDay) {
      currentDay = day;
      items.push({
        kind: 'day',
        key: `day-${day}`,
        label: dayLabel(entry.at, now),
      });
    }
    if ('message' in entry) {
      items.push({
        kind: 'message',
        key: entry.message.id,
        message: entry.message,
        agentName:
          entry.message.author === 'agent'
            ? agentNameAt(entry.at, ownerships, agentNames)
            : null,
        inReplyToAgentName:
          entry.message.inReplyTo?.author === 'agent'
            ? agentNameAt(
                new Date(entry.message.inReplyTo.sentAt),
                ownerships,
                agentNames,
              )
            : null,
      });
    } else {
      const { owner, startedAt } = entry.ownership;
      items.push({
        kind: 'ownership',
        key: `ownership-${startedAt}`,
        owner: owner.type,
        label:
          owner.type === 'human'
            ? `Você assumiu a conversa · ${clockTime(entry.at)}`
            : `Você devolveu a conversa ao agente · ${clockTime(entry.at)}`,
      });
    }
  }
  return items;
}

function agentNameAt(
  at: Date,
  ownerships: ConversationOwnershipResponseDto[],
  agentNames: Map<string, string>,
): string {
  const ownership = ownerships.find(
    ({ owner, startedAt, endedAt }) =>
      owner.type === 'agent' &&
      new Date(startedAt) <= at &&
      (endedAt === null || at < new Date(endedAt)),
  );
  const agentId = ownership?.owner.agentId;
  return (agentId && agentNames.get(agentId)) || 'Agente';
}
