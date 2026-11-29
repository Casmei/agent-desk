import { Injectable, Logger } from '@nestjs/common';
import { LlmProviderKey } from '../domain/llm-provider-key.entity.js';
import {
  type LlmProviderKeyOutput,
  LlmProviderKeyPort,
} from './llm-provider-key.port.js';

export interface SaveLlmProviderKeyInput {
  provider: string;
  apiKey: string;
}

@Injectable()
export class SaveLlmProviderKey {
  private readonly logger = new Logger(SaveLlmProviderKey.name);

  constructor(private readonly keys: LlmProviderKeyPort) {}

  async execute(input: SaveLlmProviderKeyInput): Promise<LlmProviderKeyOutput> {
    const stored = await this.keys.findByProvider(input.provider);
    const key = stored
      ? stored.replaceApiKey(input.apiKey)
      : LlmProviderKey.register(input);
    await this.keys.save(key);

    this.logger.log('llm provider key saved', { provider: key.provider });
    return { provider: key.provider, updatedAt: key.updatedAt };
  }
}
