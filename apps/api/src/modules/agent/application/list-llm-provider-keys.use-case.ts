import { Injectable } from '@nestjs/common';
import {
  type LlmProviderKeyOutput,
  LlmProviderKeyPort,
} from './llm-provider-key.port.js';

@Injectable()
export class ListLlmProviderKeys {
  constructor(private readonly keys: LlmProviderKeyPort) {}

  async execute(): Promise<LlmProviderKeyOutput[]> {
    const keys = await this.keys.list();
    return keys.map((key) => ({
      provider: key.provider,
      updatedAt: key.updatedAt,
    }));
  }
}
