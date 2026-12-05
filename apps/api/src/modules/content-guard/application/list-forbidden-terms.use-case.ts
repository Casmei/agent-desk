import { Injectable } from '@nestjs/common';
import {
  type ForbiddenTermOutput,
  ForbiddenTermPort,
  toForbiddenTermOutput,
} from './forbidden-term.port.js';

@Injectable()
export class ListForbiddenTerms {
  constructor(private readonly forbiddenTerms: ForbiddenTermPort) {}

  async execute({
    businessId,
  }: {
    businessId: string;
  }): Promise<ForbiddenTermOutput[]> {
    const terms = await this.forbiddenTerms.list(businessId);
    return terms.map(toForbiddenTermOutput);
  }
}
