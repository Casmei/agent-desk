import { Module } from '@nestjs/common';
import { AgentPort } from './application/agent.port.js';
import { CreateAgent } from './application/create-agent.use-case.js';
import { FindAgentForNewConversations } from './application/find-agent-for-new-conversations.use-case.js';
import { ListAgents } from './application/list-agents.use-case.js';
import { UpdateAgent } from './application/update-agent.use-case.js';
import { AgentRepository } from './infrastructure/agent.repository.js';
import { AgentsController } from './interface/agents.controller.js';
import { ListLlmProviderKeys } from './application/list-llm-provider-keys.use-case.js';
import { LlmProviderKeyPort } from './application/llm-provider-key.port.js';
import { SaveLlmProviderKey } from './application/save-llm-provider-key.use-case.js';
import { LlmProviderKeyRepository } from './infrastructure/llm-provider-key.repository.js';
import { LlmProviderKeysController } from './interface/llm-provider-keys.controller.js';

@Module({
  controllers: [AgentsController, LlmProviderKeysController],
  providers: [
    CreateAgent,
    ListAgents,
    UpdateAgent,
    FindAgentForNewConversations,
    { provide: AgentPort, useClass: AgentRepository },
    SaveLlmProviderKey,
    ListLlmProviderKeys,
    { provide: LlmProviderKeyPort, useClass: LlmProviderKeyRepository },
  ],
  exports: [FindAgentForNewConversations],
})
export class AgentModule {}
