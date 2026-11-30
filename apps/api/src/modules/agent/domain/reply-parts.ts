// Fixed for now; making it configurable per agent is on the roadmap. The instruction and the limit must agree.
const MAX_REPLY_PARTS = 4;
const PART_SEPARATOR = '\n\n';

export const REPLY_FORMAT_INSTRUCTION = `## Formato da resposta

Você conversa pelo WhatsApp. Escreva como uma pessoa: mensagens curtas, de uma ou duas frases. Separe cada mensagem com uma linha em branco. Use no máximo ${MAX_REPLY_PARTS} mensagens por resposta.`;

/** The messages a reply goes out as (`ReplyPart`): one per blank-line-separated block, the excess joined into the last one. */
export function replyParts(text: string): string[] {
  const parts = text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length <= MAX_REPLY_PARTS) return parts;
  return [
    ...parts.slice(0, MAX_REPLY_PARTS - 1),
    parts.slice(MAX_REPLY_PARTS - 1).join(PART_SEPARATOR),
  ];
}
