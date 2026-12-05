import { Injectable } from '@nestjs/common';
import { ForbiddenTermPort } from './forbidden-term.port.js';

/** The forbidden terms found in the texts of an automatic message (REQ-CG-03). */
@Injectable()
export class FindViolatedTerms {
  constructor(private readonly forbiddenTerms: ForbiddenTermPort) {}

  async execute({
    businessId,
    texts,
  }: {
    businessId: string;
    texts: string[];
  }): Promise<string[]> {
    const terms = await this.forbiddenTerms.list(businessId);
    return terms
      .filter((forbidden) => texts.some((text) => forbidden.appearsIn(text)))
      .map((forbidden) => forbidden.term);
  }
}
