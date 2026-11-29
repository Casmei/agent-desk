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
  Post,
  Put,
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
import { CreateCredential } from '../application/create-credential.use-case.js';
import type { CredentialOutput } from '../application/credential.port.js';
import { ListCredentials } from '../application/list-credentials.use-case.js';
import { RemoveCredential } from '../application/remove-credential.use-case.js';
import { ReplaceCredential } from '../application/replace-credential.use-case.js';
import { CredentialInUseError } from '../domain/credential-in-use.error.js';
import { CredentialNotFoundError } from '../domain/credential-not-found.error.js';
import {
  CredentialResponseDto,
  EvolutionCredentialDto,
  OpenRouterCredentialDto,
} from './credential.dto.js';

@ApiTags('credentials')
@ApiSecurity('admin-token')
@ApiUnauthorizedResponse({
  description: 'Sem o x-admin-token ou com valor errado.',
})
@Controller('credentials')
export class CredentialsController {
  constructor(
    private readonly createCredential: CreateCredential,
    private readonly listCredentials: ListCredentials,
    private readonly replaceCredential: ReplaceCredential,
    private readonly removeCredential: RemoveCredential,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista as credenciais, sem os segredos' })
  @ApiOkResponse({ type: [CredentialResponseDto] })
  list(): Promise<CredentialOutput[]> {
    return this.listCredentials.execute();
  }

  @Post('evolution')
  @ApiOperation({ summary: 'Cadastra uma credencial da Evolution' })
  @ApiCreatedResponse({ type: CredentialResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  createEvolution(
    @Body() dto: EvolutionCredentialDto,
  ): Promise<CredentialOutput> {
    return this.createCredential.execute({
      type: 'evolution',
      ...evolutionContent(dto),
    });
  }

  @Post('openrouter')
  @ApiOperation({ summary: 'Cadastra uma credencial do OpenRouter' })
  @ApiCreatedResponse({ type: CredentialResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  createOpenRouter(
    @Body() dto: OpenRouterCredentialDto,
  ): Promise<CredentialOutput> {
    return this.createCredential.execute({
      type: 'openrouter',
      ...openRouterContent(dto),
    });
  }

  @Put('evolution/:credentialId')
  @ApiOperation({ summary: 'Troca os dados de uma credencial da Evolution' })
  @ApiOkResponse({ type: CredentialResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({
    description: 'Credencial da Evolution não encontrada.',
  })
  async replaceEvolution(
    @Param('credentialId', ParseUUIDPipe) credentialId: string,
    @Body() dto: EvolutionCredentialDto,
  ): Promise<CredentialOutput> {
    try {
      return await this.replaceCredential.execute({
        credentialId,
        type: 'evolution',
        ...evolutionContent(dto),
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Put('openrouter/:credentialId')
  @ApiOperation({ summary: 'Troca os dados de uma credencial do OpenRouter' })
  @ApiOkResponse({ type: CredentialResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({
    description: 'Credencial do OpenRouter não encontrada.',
  })
  async replaceOpenRouter(
    @Param('credentialId', ParseUUIDPipe) credentialId: string,
    @Body() dto: OpenRouterCredentialDto,
  ): Promise<CredentialOutput> {
    try {
      return await this.replaceCredential.execute({
        credentialId,
        type: 'openrouter',
        ...openRouterContent(dto),
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Delete(':credentialId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a credencial' })
  @ApiNoContentResponse({ description: 'Credencial removida.' })
  @ApiNotFoundResponse({ description: 'Credencial não encontrada.' })
  @ApiConflictResponse({
    description: 'A credencial está em uso por uma conexão ou um agente.',
  })
  async remove(
    @Param('credentialId', ParseUUIDPipe) credentialId: string,
  ): Promise<void> {
    try {
      await this.removeCredential.execute({ credentialId });
    } catch (error) {
      throw toHttpError(error);
    }
  }
}

function evolutionContent(dto: EvolutionCredentialDto) {
  return {
    name: dto.name,
    settings: { baseUrl: dto.baseUrl },
    secrets: { apiKey: dto.apiKey },
  };
}

function openRouterContent(dto: OpenRouterCredentialDto) {
  return { name: dto.name, settings: {}, secrets: { apiKey: dto.apiKey } };
}

function toHttpError(error: unknown): unknown {
  if (error instanceof CredentialNotFoundError) {
    return new NotFoundException(error.message);
  }
  if (error instanceof CredentialInUseError) {
    return new ConflictException(error.message);
  }
  return error;
}
