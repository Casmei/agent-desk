import { Module } from '@nestjs/common';
import { AgentPort } from './application/agent.port.js';
import { AgentSkillPort } from './application/agent-skill.port.js';
import { AssociateSkill } from './application/associate-skill.use-case.js';
import { CreateAgent } from './application/create-agent.use-case.js';
import { DissociateSkill } from './application/dissociate-skill.use-case.js';
import { ListAgentSkills } from './application/list-agent-skills.use-case.js';
import { AgentSkillRepository } from './infrastructure/agent-skill.repository.js';
import { AgentSkillsController } from './interface/agent-skills.controller.js';
import { CreateSkill } from './application/create-skill.use-case.js';
import { ListSkills } from './application/list-skills.use-case.js';
import { RemoveSkill } from './application/remove-skill.use-case.js';
import { SkillPort } from './application/skill.port.js';
import { UpdateSkill } from './application/update-skill.use-case.js';
import { SkillRepository } from './infrastructure/skill.repository.js';
import { SkillsController } from './interface/skills.controller.js';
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
  controllers: [
    AgentsController,
    AgentSkillsController,
    SkillsController,
    LlmProviderKeysController,
  ],
  providers: [
    CreateAgent,
    ListAgents,
    UpdateAgent,
    FindAgentForNewConversations,
    { provide: AgentPort, useClass: AgentRepository },
    CreateSkill,
    ListSkills,
    UpdateSkill,
    RemoveSkill,
    { provide: SkillPort, useClass: SkillRepository },
    AssociateSkill,
    DissociateSkill,
    ListAgentSkills,
    { provide: AgentSkillPort, useClass: AgentSkillRepository },
    SaveLlmProviderKey,
    ListLlmProviderKeys,
    { provide: LlmProviderKeyPort, useClass: LlmProviderKeyRepository },
  ],
  exports: [FindAgentForNewConversations],
})
export class AgentModule {}
