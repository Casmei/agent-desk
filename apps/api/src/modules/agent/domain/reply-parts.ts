import { InvalidAgentReplyError } from './invalid-agent-reply.error.js';

// Fixed for now; making it configurable per agent is on the roadmap.
const MAX_REPLY_PARTS = 4;
const PART_SEPARATOR = '\n\n';

/** The JSON Schema the model answers in: the reply as the messages it goes out as (ADR 0030). */
export const REPLY_FORMAT = {
  name: 'reply',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['parts'],
    properties: {
      parts: {
        type: 'array',
        description: `As mensagens da resposta, na ordem em que vão para o contato no WhatsApp. Escreva como uma pessoa: de 1 a ${MAX_REPLY_PARTS} mensagens curtas.`,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['type', 'text'],
          properties: {
            type: { type: 'string', enum: ['text'] },
            text: { type: 'string' },
          },
        },
      },
    },
  },
};

/** The messages a reply goes out as (`ReplyPart`), the excess joined into the last one. */
export function replyParts(reply: string): string[] {
  const parts = textsOf(reply)
    .map((text) => text.trim())
    .filter((text) => text.length > 0);
  if (parts.length === 0) throw new InvalidAgentReplyError();
  if (parts.length <= MAX_REPLY_PARTS) return parts;
  return [
    ...parts.slice(0, MAX_REPLY_PARTS - 1),
    parts.slice(MAX_REPLY_PARTS - 1).join(PART_SEPARATOR),
  ];
}

function textsOf(reply: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(reply);
  } catch {
    throw new InvalidAgentReplyError();
  }
  const parts = (parsed as { parts?: unknown } | null)?.parts;
  if (!Array.isArray(parts)) throw new InvalidAgentReplyError();
  return parts.map((part: { text?: unknown }) => {
    if (typeof part?.text !== 'string') throw new InvalidAgentReplyError();
    return part.text;
  });
}
