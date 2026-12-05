import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { EventPublisherModule } from '../../shared/events/event-publisher.module.js';
import { env } from '../../shared/config/env.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { CredentialsModule } from '../credentials/credentials.module.js';
import { ToolsModule } from '../tools/tools.module.js';
import { SendingGuardsModule } from '../sending-guards/sending-guards.module.js';
import { ContentGuardModule } from '../content-guard/content-guard.module.js';
import { UsageModule } from '../usage/usage.module.js';
import { CloseDebounceWindow } from './application/close-debounce-window.use-case.js';
import {
  DEBOUNCE_WINDOW_QUEUE,
  DebounceWindowPort,
} from './application/debounce-window.port.js';
import { OpenDebounceWindow } from './application/open-debounce-window.use-case.js';
import { DebounceWindowQueue } from './infrastructure/debounce-window.queue.js';
import { DebounceWindowConsumer } from './interface/debounce-window.consumer.js';
import { AgentPort } from './application/agent.port.js';
import { AgentRunPort } from './application/agent-run.port.js';
import { AgentSkillPort } from './application/agent-skill.port.js';
import { AssociateSkill } from './application/associate-skill.use-case.js';
import { CreateAgent } from './application/create-agent.use-case.js';
import { DissociateSkill } from './application/dissociate-skill.use-case.js';
import { ListAgentSkills } from './application/list-agent-skills.use-case.js';
import { AgentRunRepository } from './infrastructure/agent-run.repository.js';
import { AgentSkillRepository } from './infrastructure/agent-skill.repository.js';
import { AgentSkillsController } from './interface/agent-skills.controller.js';
import { AgentToolPort } from './application/agent-tool.port.js';
import { AssociateTool } from './application/associate-tool.use-case.js';
import { DissociateTool } from './application/dissociate-tool.use-case.js';
import { ListAgentTools } from './application/list-agent-tools.use-case.js';
import { AgentToolRepository } from './infrastructure/agent-tool.repository.js';
import { AgentToolsController } from './interface/agent-tools.controller.js';
import { CreateSkill } from './application/create-skill.use-case.js';
import { ListSkills } from './application/list-skills.use-case.js';
import { RemoveSkill } from './application/remove-skill.use-case.js';
import { SkillPort } from './application/skill.port.js';
import { UpdateSkill } from './application/update-skill.use-case.js';
import { SkillRepository } from './infrastructure/skill.repository.js';
import { SkillsController } from './interface/skills.controller.js';
import { DeliverAgentReply } from './application/deliver-agent-reply.use-case.js';
import { ExecuteAgentRun } from './application/execute-agent-run.use-case.js';
import { FindAgentForNewConversations } from './application/find-agent-for-new-conversations.use-case.js';
import { ListAgents } from './application/list-agents.use-case.js';
import { UpdateAgent } from './application/update-agent.use-case.js';
import { AgentRepository } from './infrastructure/agent.repository.js';
import { AgentRunsController } from './interface/agent-runs.controller.js';
import { GetAgentRunInsights } from './application/get-agent-run-insights.use-case.js';
import { AgentsController } from './interface/agents.controller.js';
import { LlmProvider } from './application/llm-provider.port.js';
import { OpenRouterLlmProvider } from './infrastructure/openrouter/openrouter.llm-provider.js';

@Module({
  imports: [
    ConversationsModule,
    CredentialsModule,
    ToolsModule,
    SendingGuardsModule,
    ContentGuardModule,
    UsageModule,
    EventPublisherModule,
    BullModule.registerQueue({ name: DEBOUNCE_WINDOW_QUEUE }),
  ],
  controllers: [
    AgentsController,
    AgentRunsController,
    AgentSkillsController,
    AgentToolsController,
    SkillsController,
  ],
  providers: [
    CreateAgent,
    ListAgents,
    UpdateAgent,
    GetAgentRunInsights,
    FindAgentForNewConversations,
    OpenDebounceWindow,
    CloseDebounceWindow,
    ExecuteAgentRun,
    DeliverAgentReply,
    DebounceWindowConsumer,
    { provide: DebounceWindowPort, useClass: DebounceWindowQueue },
    { provide: AgentRunPort, useClass: AgentRunRepository },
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
    AssociateTool,
    DissociateTool,
    ListAgentTools,
    { provide: AgentToolPort, useClass: AgentToolRepository },
    {
      provide: LlmProvider,
      useFactory: () => new OpenRouterLlmProvider(env.OPENROUTER_BASE_URL),
    },
  ],
  exports: [FindAgentForNewConversations, OpenDebounceWindow],
})
export class AgentModule {}
