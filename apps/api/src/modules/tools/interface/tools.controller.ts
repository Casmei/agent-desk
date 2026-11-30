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
import { CreateTool } from '../application/create-tool.use-case.js';
import { ListTools } from '../application/list-tools.use-case.js';
import { RemoveTool } from '../application/remove-tool.use-case.js';
import type { ToolOutput } from '../application/tool.port.js';
import { UpdateTool } from '../application/update-tool.use-case.js';
import { ToolCredentialNotFoundError } from '../domain/tool-credential-not-found.error.js';
import { ToolNameTakenError } from '../domain/tool-name-taken.error.js';
import { ToolNotFoundError } from '../domain/tool-not-found.error.js';
import { CreateToolDto, ToolResponseDto, UpdateToolDto } from './tool.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';

@ApiTags('tools')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('tools')
export class ToolsController {
  constructor(
    private readonly createTool: CreateTool,
    private readonly listTools: ListTools,
    private readonly updateTool: UpdateTool,
    private readonly removeTool: RemoveTool,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista as ferramentas, em ordem de nome' })
  @ApiOkResponse({ type: [ToolResponseDto] })
  list(@CurrentBusiness() businessId: string): Promise<ToolOutput[]> {
    return this.listTools.execute({ businessId });
  }

  @Post()
  @ApiOperation({ summary: 'Cadastra uma ferramenta por webhook' })
  @ApiCreatedResponse({ type: ToolResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({
    description: 'Credencial de cabeçalho HTTP não encontrada.',
  })
  @ApiConflictResponse({
    description:
      'Já existe uma ferramenta com esse nome, ou o nome é reservado.',
  })
  async create(
    @CurrentBusiness() businessId: string,
    @Body() dto: CreateToolDto,
  ): Promise<ToolOutput> {
    try {
      return await this.createTool.execute({
        businessId,
        name: dto.name,
        description: dto.description,
        parameters: dto.parameters,
        method: dto.method,
        url: dto.url,
        credentialId: dto.credentialId,
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Patch(':toolId')
  @ApiOperation({ summary: 'Atualiza os campos informados da ferramenta' })
  @ApiOkResponse({ type: ToolResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({
    description: 'Ferramenta ou credencial não encontradas.',
  })
  @ApiConflictResponse({
    description:
      'Já existe uma ferramenta com esse nome, ou o nome é reservado.',
  })
  async update(
    @CurrentBusiness() businessId: string,
    @Param('toolId', ParseUUIDPipe) toolId: string,
    @Body() dto: UpdateToolDto,
  ): Promise<ToolOutput> {
    try {
      return await this.updateTool.execute({
        businessId,
        toolId,
        name: dto.name,
        description: dto.description,
        parameters: dto.parameters,
        method: dto.method,
        url: dto.url,
        credentialId: dto.credentialId,
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Delete(':toolId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a ferramenta' })
  @ApiNoContentResponse({ description: 'Ferramenta removida.' })
  @ApiNotFoundResponse({ description: 'Ferramenta não encontrada.' })
  async remove(
    @CurrentBusiness() businessId: string,
    @Param('toolId', ParseUUIDPipe) toolId: string,
  ): Promise<void> {
    try {
      await this.removeTool.execute({ businessId, toolId });
    } catch (error) {
      throw toHttpError(error);
    }
  }
}

function toHttpError(error: unknown): unknown {
  if (
    error instanceof ToolNotFoundError ||
    error instanceof ToolCredentialNotFoundError
  ) {
    return new NotFoundException(error.message);
  }
  if (error instanceof ToolNameTakenError) {
    return new ConflictException(error.message);
  }
  return error;
}
