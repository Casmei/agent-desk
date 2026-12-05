import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AgentOutput } from '../application/agent.port.js';
import { CreateAgent } from '../application/create-agent.use-case.js';
import { ListAgents } from '../application/list-agents.use-case.js';
import { UpdateAgent } from '../application/update-agent.use-case.js';
import { AgentAlreadyExistsError } from '../domain/agent-already-exists.error.js';
import { AgentCredentialNotFoundError } from '../domain/agent-credential-not-found.error.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import {
  AgentResponseDto,
  CreateAgentDto,
  UpdateAgentDto,
} from './agent.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';

@ApiTags('agents')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('agents')
export class AgentsController {
  constructor(
    private readonly createAgent: CreateAgent,
    private readonly listAgents: ListAgents,
    private readonly updateAgent: UpdateAgent,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista os agentes (no MVP, no máximo um)' })
  @ApiOkResponse({ type: [AgentResponseDto] })
  list(@CurrentBusiness() businessId: string): Promise<AgentOutput[]> {
    return this.listAgents.execute({ businessId });
  }

  @Post()
  @ApiOperation({
    summary: 'Cria o agente, com os padrões nos limites omitidos',
  })
  @ApiCreatedResponse({ type: AgentResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiConflictResponse({ description: 'Já existe um agente.' })
  @ApiNotFoundResponse({
    description: 'Credencial do provedor de modelo não encontrada.',
  })
  async create(
    @CurrentBusiness() businessId: string,
    @Body() dto: CreateAgentDto,
  ): Promise<AgentOutput> {
    try {
      return await this.createAgent.execute({
        businessId,
        name: dto.name,
        model: dto.model,
        instructions: dto.instructions,
        historyMessageCount: dto.historyMessageCount,
        maxIterations: dto.maxIterations,
        maxInterruptions: dto.maxInterruptions,
        takesNewConversations: dto.takesNewConversations,
        credentialId: dto.credentialId,
        spendingLimitPerConversationMicroUsd:
          dto.spendingLimitPerConversationMicroUsd,
        spendingLimitPerDayMicroUsd: dto.spendingLimitPerDayMicroUsd,
      });
    } catch (error) {
      if (error instanceof AgentAlreadyExistsError) {
        throw new ConflictException(error.message);
      }
      if (error instanceof AgentCredentialNotFoundError) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }

  @Patch(':agentId')
  @ApiOperation({ summary: 'Atualiza os campos informados do agente' })
  @ApiOkResponse({ type: AgentResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({
    description: 'Agente ou credencial do provedor de modelo não encontrados.',
  })
  async update(
    @CurrentBusiness() businessId: string,
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Body() dto: UpdateAgentDto,
  ): Promise<AgentOutput> {
    try {
      return await this.updateAgent.execute({
        businessId,
        agentId,
        name: dto.name,
        model: dto.model,
        instructions: dto.instructions,
        historyMessageCount: dto.historyMessageCount,
        maxIterations: dto.maxIterations,
        maxInterruptions: dto.maxInterruptions,
        takesNewConversations: dto.takesNewConversations,
        credentialId: dto.credentialId,
        spendingLimitPerConversationMicroUsd:
          dto.spendingLimitPerConversationMicroUsd,
        spendingLimitPerDayMicroUsd: dto.spendingLimitPerDayMicroUsd,
      });
    } catch (error) {
      if (
        error instanceof AgentNotFoundError ||
        error instanceof AgentCredentialNotFoundError
      ) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }
}
