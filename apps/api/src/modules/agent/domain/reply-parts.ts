import { InvalidAgentReplyError } from './invalid-agent-reply.error.js';

// Fixed for now; making it configurable per agent is on the roadmap.
const MAX_TEXT_PARTS = 4;
const MAX_IMAGE_PARTS = 3;
const PART_SEPARATOR = '\n\n';

/** One of the messages a reply goes out as (`ReplyPart`). */
export type ReplyPart =
  | { type: 'text'; text: string }
  | { type: 'image'; url: string; caption: string };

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
        description: `As mensagens da resposta, na ordem em que vão para o contato no WhatsApp. Escreva como uma pessoa: de 1 a ${MAX_TEXT_PARTS} mensagens curtas. Para mostrar uma foto, use uma parte do tipo image com a URL exatamente como veio de uma ferramenta (até ${MAX_IMAGE_PARTS} fotos).`,
        items: {
          anyOf: [
            {
              type: 'object',
              additionalProperties: false,
              required: ['type', 'text'],
              properties: {
                type: { type: 'string', enum: ['text'] },
                text: { type: 'string' },
              },
            },
            {
              type: 'object',
              additionalProperties: false,
              required: ['type', 'url', 'caption'],
              properties: {
                type: { type: 'string', enum: ['image'] },
                url: { type: 'string' },
                caption: { type: 'string' },
              },
            },
          ],
        },
      },
    },
  },
};

/**
 * The messages a reply goes out as. An image only goes out when its URL came in
 * one of `toolResults`, so the model cannot make up a link. `droppedImages` has
 * the URLs, without their query, of the images left out.
 */
export function replyParts(
  reply: string,
  toolResults: string[],
): { parts: ReplyPart[]; droppedImages: string[] } {
  const parts: ReplyPart[] = [];
  let texts = 0;
  let images = 0;
  const droppedImages: string[] = [];
  for (const part of partsOf(reply)) {
    if (part.type === 'image') {
      const url = toolUrlOf(part.url, toolResults);
      if (!url || images === MAX_IMAGE_PARTS) {
        droppedImages.push(withoutQuery(part.url));
        continue;
      }
      images++;
      parts.push({ ...part, url });
      continue;
    }
    const text = part.text.trim();
    if (text.length === 0) continue;
    if (texts === MAX_TEXT_PARTS) {
      joinIntoLastText(parts, text);
      continue;
    }
    texts++;
    parts.push({ type: 'text', text });
  }
  if (parts.length === 0) throw new InvalidAgentReplyError();
  return { parts, droppedImages };
}

const URL_PATTERN = /https?:\/\/[^\s"'<>\\]+/g;

/**
 * The URL, as the tool returned it, of the image the model pointed to. Models
 * often miscopy the long token of a signed URL, so a URL whose address (without
 * the query) came from a tool goes out with the query of the tool.
 */
function toolUrlOf(url: string, toolResults: string[]): string | null {
  const toolUrls = toolResults.flatMap(
    (result) => result.match(URL_PATTERN) ?? [],
  );
  if (toolUrls.includes(url)) return url;
  const address = withoutQuery(url);
  return toolUrls.find((toolUrl) => withoutQuery(toolUrl) === address) ?? null;
}

function withoutQuery(url: string): string {
  return url.split(/[?#]/)[0] ?? url;
}

function joinIntoLastText(parts: ReplyPart[], text: string): void {
  const last = parts.findLast((part) => part.type === 'text');
  if (last?.type === 'text') last.text += `${PART_SEPARATOR}${text}`;
}

function partsOf(reply: string): ReplyPart[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(reply);
  } catch {
    throw new InvalidAgentReplyError();
  }
  const parts = (parsed as { parts?: unknown } | null)?.parts;
  if (!Array.isArray(parts)) throw new InvalidAgentReplyError();
  return parts.map(toPart);
}

function toPart(part: Record<string, unknown> | null): ReplyPart {
  if (part?.type === 'image') {
    if (typeof part.url !== 'string' || typeof part.caption !== 'string') {
      throw new InvalidAgentReplyError();
    }
    return { type: 'image', url: part.url, caption: part.caption };
  }
  if (typeof part?.text !== 'string') throw new InvalidAgentReplyError();
  return { type: 'text', text: part.text };
}
