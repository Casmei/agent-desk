import { Injectable } from '@nestjs/common';
import { type NewUsage, Usage } from '../domain/usage.entity.js';
import { UsagePort } from './usage.port.js';

/** Records what one call to the model spent, even when the run ends up discarded (REQ-US-01). */
@Injectable()
export class RecordUsage {
  constructor(private readonly usages: UsagePort) {}

  async execute(input: NewUsage): Promise<void> {
    await this.usages.record(Usage.record(input));
  }
}
