import type { Agent } from './agent.entity.js';
import { agentInstructions } from './agent-instructions.js';
import { AUDIO_INDICATION } from './audio-indication.js';
import type { Skill } from './skill.entity.js';

const IMAGE_NOTE = '[foto enviada]';

export interface ContextMessage {
  author: 'contact' | 'agent' | 'human';
  content: string;
  isAudio: boolean;
  isImage: boolean;
  /** The earlier message this one replies to. */
  inReplyTo: Omit<ContextMessage, 'inReplyTo' | 'sentAt'> | null;
  sentAt: Date;
}

/** A tool call of an earlier completed run of the conversation. */
export interface ContextToolCall {
  id: string;
  toolName: string;
  arguments: Record<string, unknown>;
  status: 'succeeded' | 'failed';
  response: string | null;
  error: string | null;
  calledAt: Date;
}

export type AgentContextEntry =
  | { kind: 'instructions'; text: string }
  | { kind: 'contact_message'; text: string }
  | { kind: 'reply'; text: string }
  | {
      kind: 'tool_call';
      id: string;
      toolName: string;
      arguments: Record<string, unknown>;
      result: string;
    };

/** What the agent sees in a run: its instructions and the conversation so far, with the tool calls it already made. */
export class AgentContext {
  private constructor(readonly entries: AgentContextEntry[]) {}

  static build({
    agent,
    skills,
    history,
    toolCalls,
  }: {
    agent: Agent;
    skills: Skill[];
    /** Oldest first. */
    history: ContextMessage[];
    /** Oldest first. */
    toolCalls: ContextToolCall[];
  }): AgentContext {
    const timeline: { at: Date; entry: AgentContextEntry }[] = [
      ...history.map((message) => ({
        at: message.sentAt,
        entry: messageEntry(message),
      })),
      ...toolCalls.map((call) => ({
        at: call.calledAt,
        entry: toolCallEntry(call),
      })),
    ];
    // A stable sort keeps the history order when two entries share the same instant.
    timeline.sort((a, b) => a.at.getTime() - b.at.getTime());
    return new AgentContext([
      { kind: 'instructions', text: agentInstructions(agent, skills) },
      ...timeline.map(({ entry }) => entry),
    ]);
  }
}

function messageEntry(message: ContextMessage): AgentContextEntry {
  // The human answers from the business number, so both humans and the agent reply on the business side.
  return {
    kind: message.author === 'contact' ? 'contact_message' : 'reply',
    text: message.inReplyTo
      ? `[em resposta a: "${textOf(message.inReplyTo)}"] ${textOf(message)}`
      : textOf(message),
  };
}

function textOf(
  message: Pick<ContextMessage, 'content' | 'isAudio' | 'isImage'>,
): string {
  if (message.isAudio) return AUDIO_INDICATION;
  // The model cannot see the image, only that it went out with this caption.
  if (message.isImage) return `${IMAGE_NOTE} ${message.content}`;
  return message.content;
}

function toolCallEntry(call: ContextToolCall): AgentContextEntry {
  return {
    kind: 'tool_call',
    id: call.id,
    toolName: call.toolName,
    arguments: call.arguments,
    // The same result the model got when the call was made.
    result:
      call.status === 'succeeded'
        ? (call.response ?? '')
        : JSON.stringify({ error: call.error }),
  };
}
