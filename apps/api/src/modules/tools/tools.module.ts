import { Module } from '@nestjs/common';
import { env } from '../../shared/config/env.js';
import { CredentialsModule } from '../credentials/credentials.module.js';
import { CallTool } from './application/call-tool.use-case.js';
import { CreateTool } from './application/create-tool.use-case.js';
import { ListToolCallsByAgentRuns } from './application/list-tool-calls-by-agent-runs.use-case.js';
import { ListToolsByIds } from './application/list-tools-by-ids.use-case.js';
import { ListTools } from './application/list-tools.use-case.js';
import { RemoveTool } from './application/remove-tool.use-case.js';
import { ToolCallPort } from './application/tool-call.port.js';
import { ToolCaller } from './application/tool-caller.port.js';
import { ToolPort } from './application/tool.port.js';
import { UpdateTool } from './application/update-tool.use-case.js';
import { HttpToolCaller } from './infrastructure/http-tool-caller.js';
import { ToolCallRepository } from './infrastructure/tool-call.repository.js';
import { ToolRepository } from './infrastructure/tool.repository.js';
import { ToolsController } from './interface/tools.controller.js';

@Module({
  imports: [CredentialsModule],
  controllers: [ToolsController],
  providers: [
    CreateTool,
    ListTools,
    UpdateTool,
    RemoveTool,
    ListToolsByIds,
    ListToolCallsByAgentRuns,
    CallTool,
    { provide: ToolPort, useClass: ToolRepository },
    { provide: ToolCallPort, useClass: ToolCallRepository },
    {
      provide: ToolCaller,
      useFactory: () => new HttpToolCaller(env.TOOL_WEBHOOK_TIMEOUT_MS),
    },
  ],
  exports: [ListToolsByIds, ListToolCallsByAgentRuns, CallTool],
})
export class ToolsModule {}
