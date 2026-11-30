import {
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { ToolOutput } from '../../tools/application/tool.port.js';
import { AssociateTool } from '../application/associate-tool.use-case.js';
import { DissociateTool } from '../application/dissociate-tool.use-case.js';
import { ListAgentTools } from '../application/list-agent-tools.use-case.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { AgentToolNotFoundError } from '../domain/agent-tool-not-found.error.js';
import { AgentToolResponseDto } from './agent-tool.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';

@ApiTags('agents')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('agents/:agentId/tools')
export class AgentToolsController {
  constructor(
    private readonly associateTool: AssociateTool,
    private readonly dissociateTool: DissociateTool,
    private readonly listAgentTools: ListAgentTools,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lista as ferramentas do agente, na ordem em que foram associadas',
  })
  @ApiOkResponse({ type: [AgentToolResponseDto] })
  @ApiNotFoundResponse({ description: 'Agente não encontrado.' })
  async list(
    @CurrentBusiness() businessId: string,
    @Param('agentId', ParseUUIDPipe) agentId: string,
  ): Promise<ToolOutput[]> {
    try {
      return await this.listAgentTools.execute({ businessId, agentId });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Put(':toolId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Associa a ferramenta ao agente (idempotente)' })
  @ApiNoContentResponse({ description: 'Ferramenta associada.' })
  @ApiNotFoundResponse({ description: 'Agente ou ferramenta não encontrados.' })
  async associate(
    @CurrentBusiness() businessId: string,
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('toolId', ParseUUIDPipe) toolId: string,
  ): Promise<void> {
    try {
      await this.associateTool.execute({ businessId, agentId, toolId });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Delete(':toolId')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Desassocia a ferramenta do agente, sem apagá-la (idempotente)',
  })
  @ApiNoContentResponse({ description: 'Ferramenta desassociada.' })
  async dissociate(
    @CurrentBusiness() businessId: string,
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('toolId', ParseUUIDPipe) toolId: string,
  ): Promise<void> {
    await this.dissociateTool.execute({ businessId, agentId, toolId });
  }
}

function toHttpError(error: unknown): unknown {
  if (
    error instanceof AgentNotFoundError ||
    error instanceof AgentToolNotFoundError
  ) {
    return new NotFoundException(error.message);
  }
  return error;
}
