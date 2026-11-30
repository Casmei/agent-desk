import { describe, expect, it } from 'vitest';
import { replyParts } from './reply-parts.js';

describe('replyParts', () => {
  it('splits the reply at each blank line', () => {
    expect(replyParts('Temos sim!\n\nQual tamanho?')).toEqual([
      'Temos sim!',
      'Qual tamanho?',
    ]);
  });

  it('keeps lines broken by a single line break in the same part', () => {
    expect(replyParts('Temos estes tamanhos:\n- P\n- M\n- G')).toEqual([
      'Temos estes tamanhos:\n- P\n- M\n- G',
    ]);
  });

  it('ignores empty parts and trims the spaces around each part', () => {
    expect(replyParts('  Oi!  \n\n\n \n\n Tudo bem? \n\n')).toEqual([
      'Oi!',
      'Tudo bem?',
    ]);
  });

  it('joins everything past the fourth part into the fourth', () => {
    expect(replyParts('1\n\n2\n\n3\n\n4\n\n5\n\n6')).toEqual([
      '1',
      '2',
      '3',
      '4\n\n5\n\n6',
    ]);
  });

  it('is a single part when the reply has no blank line', () => {
    expect(replyParts('Temos sim! Qual tamanho?')).toEqual([
      'Temos sim! Qual tamanho?',
    ]);
  });
});
