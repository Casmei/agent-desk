import type { ForbiddenTerm } from '../domain/forbidden-term.entity.js';

export abstract class ForbiddenTermPort {
  /** In the order they were created. */
  abstract list(businessId: string): Promise<ForbiddenTerm[]>;
  abstract save(term: ForbiddenTerm): Promise<void>;
  /** False when the term does not exist. */
  abstract remove(businessId: string, id: string): Promise<boolean>;
}

export type ForbiddenTermOutput = Pick<
  ForbiddenTerm,
  'id' | 'term' | 'reason' | 'createdAt' | 'updatedAt'
>;

export function toForbiddenTermOutput(
  term: ForbiddenTerm,
): ForbiddenTermOutput {
  return {
    id: term.id,
    term: term.term,
    reason: term.reason,
    createdAt: term.createdAt,
    updatedAt: term.updatedAt,
  };
}
