import { describe, expect, it } from 'vitest';
import { ForbiddenTermNotFoundError } from '../domain/forbidden-term-not-found.error.js';
import type { ForbiddenTermPort } from './forbidden-term.port.js';
import { RemoveForbiddenTerm } from './remove-forbidden-term.use-case.js';

describe('RemoveForbiddenTerm', () => {
  it('fails when the term does not exist', async () => {
    const forbiddenTerms: ForbiddenTermPort = {
      list: async () => [],
      save: async () => {},
      remove: async () => false,
    };

    await expect(
      new RemoveForbiddenTerm(forbiddenTerms).execute({
        businessId: '00000000-0000-7000-8000-00000000b001',
        forbiddenTermId: '00000000-0000-7000-8000-0000000000f1',
      }),
    ).rejects.toBeInstanceOf(ForbiddenTermNotFoundError);
  });
});
