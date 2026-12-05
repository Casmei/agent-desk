import { Injectable } from '@nestjs/common';
import { ForbiddenTermNotFoundError } from '../domain/forbidden-term-not-found.error.js';
import { ForbiddenTermPort } from './forbidden-term.port.js';

@Injectable()
export class RemoveForbiddenTerm {
  constructor(private readonly forbiddenTerms: ForbiddenTermPort) {}

  async execute({
    businessId,
    forbiddenTermId,
  }: {
    businessId: string;
    forbiddenTermId: string;
  }): Promise<void> {
    const removed = await this.forbiddenTerms.remove(
      businessId,
      forbiddenTermId,
    );
    if (!removed) throw new ForbiddenTermNotFoundError(forbiddenTermId);
  }
}
