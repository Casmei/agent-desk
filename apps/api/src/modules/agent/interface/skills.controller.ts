import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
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
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CreateSkill } from '../application/create-skill.use-case.js';
import { ListSkills } from '../application/list-skills.use-case.js';
import { RemoveSkill } from '../application/remove-skill.use-case.js';
import type { SkillOutput } from '../application/skill.port.js';
import { UpdateSkill } from '../application/update-skill.use-case.js';
import { SkillNameTakenError } from '../domain/skill-name-taken.error.js';
import { SkillNotFoundError } from '../domain/skill-not-found.error.js';
import {
  CreateSkillDto,
  SkillResponseDto,
  UpdateSkillDto,
} from './skill.dto.js';

@ApiTags('skills')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('skills')
export class SkillsController {
  constructor(
    private readonly createSkill: CreateSkill,
    private readonly listSkills: ListSkills,
    private readonly updateSkill: UpdateSkill,
    private readonly removeSkill: RemoveSkill,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista as skills, em ordem de nome' })
  @ApiOkResponse({ type: [SkillResponseDto] })
  list(): Promise<SkillOutput[]> {
    return this.listSkills.execute();
  }

  @Post()
  @ApiOperation({ summary: 'Cria uma skill' })
  @ApiCreatedResponse({ type: SkillResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiConflictResponse({ description: 'Já existe uma skill com esse nome.' })
  async create(@Body() dto: CreateSkillDto): Promise<SkillOutput> {
    try {
      return await this.createSkill.execute({
        name: dto.name,
        instructions: dto.instructions,
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Patch(':skillId')
  @ApiOperation({ summary: 'Atualiza os campos informados da skill' })
  @ApiOkResponse({ type: SkillResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({ description: 'Skill não encontrada.' })
  @ApiConflictResponse({ description: 'Já existe uma skill com esse nome.' })
  async update(
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Body() dto: UpdateSkillDto,
  ): Promise<SkillOutput> {
    try {
      return await this.updateSkill.execute({
        skillId,
        name: dto.name,
        instructions: dto.instructions,
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Delete(':skillId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a skill' })
  @ApiNoContentResponse({ description: 'Skill removida.' })
  @ApiNotFoundResponse({ description: 'Skill não encontrada.' })
  async remove(
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<void> {
    try {
      await this.removeSkill.execute({ skillId });
    } catch (error) {
      throw toHttpError(error);
    }
  }
}

function toHttpError(error: unknown): unknown {
  if (error instanceof SkillNotFoundError) {
    return new NotFoundException(error.message);
  }
  if (error instanceof SkillNameTakenError) {
    return new ConflictException(error.message);
  }
  return error;
}
