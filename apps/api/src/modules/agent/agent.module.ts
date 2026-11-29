import { Module } from '@nestjs/common';
import { ListLlmProviderKeys } from './application/list-llm-provider-keys.use-case.js';
import { LlmProviderKeyPort } from './application/llm-provider-key.port.js';
import { SaveLlmProviderKey } from './application/save-llm-provider-key.use-case.js';
import { LlmProviderKeyRepository } from './infrastructure/llm-provider-key.repository.js';
import { LlmProviderKeysController } from './interface/llm-provider-keys.controller.js';

@Module({
  controllers: [LlmProviderKeysController],
  providers: [
    SaveLlmProviderKey,
    ListLlmProviderKeys,
    { provide: LlmProviderKeyPort, useClass: LlmProviderKeyRepository },
  ],
})
export class AgentModule {}
