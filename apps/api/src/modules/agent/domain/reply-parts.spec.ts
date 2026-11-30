import { describe, expect, it } from 'vitest';
import { InvalidAgentReplyError } from './invalid-agent-reply.error.js';
import { replyParts } from './reply-parts.js';

const structured = (...texts: string[]) =>
  JSON.stringify({ parts: texts.map((text) => ({ type: 'text', text })) });

describe('replyParts', () => {
  it('reads the parts of a structured reply, in order', () => {
    expect(replyParts(structured('Temos sim!', 'Qual tamanho?'))).toEqual([
      'Temos sim!',
      'Qual tamanho?',
    ]);
  });

  it('ignores empty parts and trims the spaces around each part', () => {
    expect(replyParts(structured('  Oi!  ', ' ', 'Tudo bem? '))).toEqual([
      'Oi!',
      'Tudo bem?',
    ]);
  });

  it('joins everything past the fourth part into the fourth', () => {
    expect(replyParts(structured('1', '2', '3', '4', '5', '6'))).toEqual([
      '1',
      '2',
      '3',
      '4\n\n5\n\n6',
    ]);
  });

  it('rejects a reply that is not in the structured format', () => {
    expect(() => replyParts('Temos sim!')).toThrow(InvalidAgentReplyError);
    expect(() => replyParts('{"parts":"Temos sim!"}')).toThrow(
      InvalidAgentReplyError,
    );
    expect(() => replyParts('{"parts":[{"type":"text"}]}')).toThrow(
      InvalidAgentReplyError,
    );
  });

  it('rejects a reply without any text to send', () => {
    expect(() => replyParts(structured(' '))).toThrow(InvalidAgentReplyError);
  });
});
