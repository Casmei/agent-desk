import { describe, expect, it } from 'vitest';
import { ForbiddenTerm } from '../domain/forbidden-term.entity.js';
import { FindViolatedTerms } from './find-violated-terms.use-case.js';
import type { ForbiddenTermPort } from './forbidden-term.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

function findWith(terms: string[]) {
  const forbiddenTerms: ForbiddenTermPort = {
    list: async () =>
      terms.map((term) =>
        ForbiddenTerm.create({ businessId, term, reason: null }),
      ),
    save: async () => {},
    remove: async () => true,
  };
  return new FindViolatedTerms(forbiddenTerms);
}

describe('FindViolatedTerms', () => {
  it('answers the terms that appear in any of the texts', async () => {
    const find = findWith(['promoção', 'concorrente', 'frete grátis']);

    const violated = await find.execute({
      businessId,
      texts: ['Temos PROMOCAO hoje!', 'E o frete é grátis.'],
    });

    expect(violated).toEqual(['promoção']);
  });

  it('answers nothing for a clean text', async () => {
    const find = findWith(['promoção']);

    expect(
      await find.execute({ businessId, texts: ['Temos camiseta azul.'] }),
    ).toEqual([]);
  });
});
