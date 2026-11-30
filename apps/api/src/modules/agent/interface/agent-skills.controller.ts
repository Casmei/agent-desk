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
import { AssociateSkill } from '../application/associate-skill.use-case.js';
import { DissociateSkill } from '../application/dissociate-skill.use-case.js';
import { ListAgentSkills } from '../application/list-agent-skills.use-case.js';
import type { SkillOutput } from '../application/skill.port.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { SkillNotFoundError } from '../domain/skill-not-found.error.js';
import { SkillResponseDto } from './skill.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';

@ApiTags('agents')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('agents/:agentId/skills')
export class AgentSkillsController {
  constructor(
    private readonly associateSkill: AssociateSkill,
    private readonly dissociateSkill: DissociateSkill,
    private readonly listAgentSkills: ListAgentSkills,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lista as skills do agente, na ordem em que foram associadas',
  })
  @ApiOkResponse({ type: [SkillResponseDto] })
  @ApiNotFoundResponse({ description: 'Agente não encontrado.' })
  async list(
    @CurrentBusiness() businessId: string,
    @Param('agentId', ParseUUIDPipe) agentId: string,
  ): Promise<SkillOutput[]> {
    try {
      return await this.listAgentSkills.execute({ businessId, agentId });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Put(':skillId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Associa a skill ao agente (idempotente)' })
  @ApiNoContentResponse({ description: 'Skill associada.' })
  @ApiNotFoundResponse({ description: 'Agente ou skill não encontrados.' })
  async associate(
    @CurrentBusiness() businessId: string,
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<void> {
    try {
      await this.associateSkill.execute({ businessId, agentId, skillId });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Delete(':skillId')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Desassocia a skill do agente, sem apagá-la (idempotente)',
  })
  @ApiNoContentResponse({ description: 'Skill desassociada.' })
  async dissociate(
    @CurrentBusiness() businessId: string,
    @Param('agentId', ParseUUIDPipe) agentId: string,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<void> {
    await this.dissociateSkill.execute({ businessId, agentId, skillId });
  }
}

function toHttpError(error: unknown): unknown {
  if (
    error instanceof AgentNotFoundError ||
    error instanceof SkillNotFoundError
  ) {
    return new NotFoundException(error.message);
  }
  return error;
}
