import { describe, expect, it } from 'vitest';
import { InvalidAgentReplyError } from './invalid-agent-reply.error.js';
import { replyParts } from './reply-parts.js';

const photo = 'https://fotos.loja.com/realme-c71.jpeg?token=abc';
const stockResult = JSON.stringify({
  aparelhos: [{ modelo: 'Realme C71', fotos: [photo] }],
});

const text = (value: string) => ({ type: 'text', text: value });
const image = (url: string, caption: string) => ({
  type: 'image',
  url,
  caption,
});
const structured = (...parts: object[]) => JSON.stringify({ parts });

describe('replyParts', () => {
  it('reads the parts of a structured reply, in order', () => {
    expect(
      replyParts(structured(text('Temos sim!'), text('Qual tamanho?')), [])
        .parts,
    ).toEqual([
      { type: 'text', text: 'Temos sim!' },
      { type: 'text', text: 'Qual tamanho?' },
    ]);
  });

  it('reads an image with its caption, in the place the model put it', () => {
    expect(
      replyParts(
        structured(
          text('Olha o que tenho'),
          image(photo, '📱 Realme C71 128gb'),
          text('Gostou?'),
        ),
        [stockResult],
      ).parts,
    ).toEqual([
      { type: 'text', text: 'Olha o que tenho' },
      { type: 'image', url: photo, caption: '📱 Realme C71 128gb' },
      { type: 'text', text: 'Gostou?' },
    ]);
  });

  it('drops an image whose URL did not come from a tool result', () => {
    expect(
      replyParts(
        structured(
          text('Olha'),
          image('https://outro.site/foto.jpeg', 'Realme C71'),
        ),
        [stockResult],
      ),
    ).toEqual({
      parts: [{ type: 'text', text: 'Olha' }],
      droppedImages: ['https://outro.site/foto.jpeg'],
    });
  });

  it('sends the URL of the tool when the model changed the token of a signed URL', () => {
    const signed =
      'https://loja.supabase.co/storage/v1/object/sign/fotos/c71.jpeg?token=eyJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJmb3Rvcy9jNzEuanBlZyJ9.Ab1-Cd2_Ef3';
    const result = JSON.stringify({ aparelhos: [{ fotos: [signed] }] });
    const changedToken =
      'https://loja.supabase.co/storage/v1/object/sign/fotos/c71.jpeg?token=eyJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJmb3Rvcy9jNzEuanBlZyJ9.Ab1-Cd2Ef3';

    expect(
      replyParts(structured(image(changedToken, 'Realme C71')), [result]),
    ).toEqual({
      parts: [{ type: 'image', url: signed, caption: 'Realme C71' }],
      droppedImages: [],
    });
  });

  it('sends the URL of the tool when the model left out the query of a signed URL', () => {
    expect(
      replyParts(
        structured(image('https://fotos.loja.com/realme-c71.jpeg', 'C71')),
        [stockResult],
      ).parts,
    ).toEqual([{ type: 'image', url: photo, caption: 'C71' }]);
  });

  it('drops an image whose path did not come from a tool result, even on the same site', () => {
    expect(
      replyParts(
        structured(
          text('Olha'),
          image('https://fotos.loja.com/outro.jpeg?token=abc', 'Outro'),
        ),
        [stockResult],
      ).droppedImages,
    ).toEqual(['https://fotos.loja.com/outro.jpeg']);
  });

  it('keeps at most three images', () => {
    const reply = structured(
      image(photo, '1'),
      image(photo, '2'),
      image(photo, '3'),
      image(photo, '4'),
    );

    expect(
      replyParts(reply, [stockResult]).parts.map(
        (part) => part.type === 'image',
      ),
    ).toEqual([true, true, true]);
  });

  it('ignores empty texts and trims the spaces around each text', () => {
    expect(
      replyParts(structured(text('  Oi!  '), text(' ')), []).parts,
    ).toEqual([{ type: 'text', text: 'Oi!' }]);
  });

  it('joins every text past the fourth into the fourth', () => {
    expect(
      replyParts(
        structured(
          text('1'),
          text('2'),
          text('3'),
          text('4'),
          image(photo, 'foto'),
          text('5'),
        ),
        [stockResult],
      ).parts,
    ).toEqual([
      { type: 'text', text: '1' },
      { type: 'text', text: '2' },
      { type: 'text', text: '3' },
      { type: 'text', text: '4\n\n5' },
      { type: 'image', url: photo, caption: 'foto' },
    ]);
  });

  it('rejects a reply that is not in the structured format', () => {
    expect(() => replyParts('Temos sim!', [])).toThrow(InvalidAgentReplyError);
    expect(() => replyParts('{"parts":"Temos sim!"}', [])).toThrow(
      InvalidAgentReplyError,
    );
    expect(() => replyParts(structured({ type: 'text' }), [])).toThrow(
      InvalidAgentReplyError,
    );
    expect(() =>
      replyParts(structured({ type: 'image', caption: 'sem url' }), []),
    ).toThrow(InvalidAgentReplyError);
  });

  it('rejects a reply with nothing left to send', () => {
    expect(() => replyParts(structured(text(' ')), [])).toThrow(
      InvalidAgentReplyError,
    );
    expect(() =>
      replyParts(structured(image('https://outro.site/foto.jpeg', 'x')), []),
    ).toThrow(InvalidAgentReplyError);
    expect(() => replyParts(structured(image('', 'x')), [stockResult])).toThrow(
      InvalidAgentReplyError,
    );
  });
});
