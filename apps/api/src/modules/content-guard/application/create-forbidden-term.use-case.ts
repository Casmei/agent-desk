import { Injectable } from '@nestjs/common';
import {
  ForbiddenTerm,
  type NewForbiddenTerm,
} from '../domain/forbidden-term.entity.js';
import {
  type ForbiddenTermOutput,
  ForbiddenTermPort,
  toForbiddenTermOutput,
} from './forbidden-term.port.js';

@Injectable()
export class CreateForbiddenTerm {
  constructor(private readonly forbiddenTerms: ForbiddenTermPort) {}

  async execute(input: NewForbiddenTerm): Promise<ForbiddenTermOutput> {
    const term = ForbiddenTerm.create(input);
    await this.forbiddenTerms.save(term);
    return toForbiddenTermOutput(term);
  }
}
