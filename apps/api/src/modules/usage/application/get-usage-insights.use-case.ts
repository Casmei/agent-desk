import { Injectable } from '@nestjs/common';
import { type UsageInsights, UsagePort } from './usage.port.js';

@Injectable()
export class GetUsageInsights {
  constructor(private readonly usages: UsagePort) {}

  execute(input: {
    businessId: string;
    from: Date;
    to: Date;
  }): Promise<UsageInsights> {
    return this.usages.insights(input.businessId, input.from, input.to);
  }
}
