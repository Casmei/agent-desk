import { describe, expect, it } from 'vitest';
import { ForbiddenTerm } from './forbidden-term.entity.js';

const businessId = '00000000-0000-7000-8000-00000000b001';
const term = (text: string) =>
  ForbiddenTerm.create({ businessId, term: text, reason: null });

describe('ForbiddenTerm', () => {
  it('appears in a text regardless of case and accents', () => {
    const promotion = term('promoção');

    expect(promotion.appearsIn('Hoje tem PROMOCAO!')).toBe(true);
    expect(promotion.appearsIn('Promoção só amanhã')).toBe(true);
  });

  it('matches a phrase across punctuation and extra spaces', () => {
    expect(term('frete grátis').appearsIn('Temos FRETE   gratis, viu?')).toBe(
      true,
    );
  });

  it('matches whole words only', () => {
    expect(term('ass').appearsIn('Sua passagem chegou')).toBe(false);
  });

  it('does not appear in a text without it', () => {
    expect(term('promoção').appearsIn('Temos camiseta azul.')).toBe(false);
  });
});
