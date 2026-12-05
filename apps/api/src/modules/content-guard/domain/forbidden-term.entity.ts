import { randomUUIDv7 } from 'node:crypto';

export interface ForbiddenTermProps {
  id: string;
  businessId: string;
  /** A word or a phrase, as the user wrote it. */
  term: string;
  reason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewForbiddenTerm = Pick<
  ForbiddenTermProps,
  'businessId' | 'term' | 'reason'
>;

/** A word or phrase that must never go out in an automatic message. */
export class ForbiddenTerm {
  readonly id: string;
  readonly businessId: string;
  readonly term: string;
  readonly reason: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ForbiddenTermProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.term = props.term;
    this.reason = props.reason;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(input: NewForbiddenTerm): ForbiddenTerm {
    const now = new Date();
    return new ForbiddenTerm({
      id: randomUUIDv7(),
      businessId: input.businessId,
      term: input.term,
      reason: input.reason,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** Whole words, ignoring case, accents and punctuation (REQ-CG-02). */
  appearsIn(text: string): boolean {
    return ` ${comparable(text)} `.includes(` ${comparable(this.term)} `);
  }
}

/** Lowercase words without accents, separated by a single space. */
function comparable(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
