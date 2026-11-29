import { Module } from '@nestjs/common';
import { CredentialsModule } from '../credentials/credentials.module.js';
import { CreateTool } from './application/create-tool.use-case.js';
import { ListTools } from './application/list-tools.use-case.js';
import { RemoveTool } from './application/remove-tool.use-case.js';
import { ToolPort } from './application/tool.port.js';
import { UpdateTool } from './application/update-tool.use-case.js';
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
    { provide: ToolPort, useClass: ToolRepository },
  ],
})
export class ToolsModule {}
