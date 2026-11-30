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
  HttpHeaderCredentialDto,
  OpenRouterCredentialDto,
} from './credential.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';

@ApiTags('credentials')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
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
  list(@CurrentBusiness() businessId: string): Promise<CredentialOutput[]> {
    return this.listCredentials.execute({ businessId });
  }

  @Post('evolution')
  @ApiOperation({ summary: 'Cadastra uma credencial da Evolution' })
  @ApiCreatedResponse({ type: CredentialResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  createEvolution(
    @CurrentBusiness() businessId: string,
    @Body() dto: EvolutionCredentialDto,
  ): Promise<CredentialOutput> {
    return this.createCredential.execute({
      businessId,
      type: 'evolution',
      ...evolutionContent(dto),
    });
  }

  @Post('openrouter')
  @ApiOperation({ summary: 'Cadastra uma credencial do OpenRouter' })
  @ApiCreatedResponse({ type: CredentialResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  createOpenRouter(
    @CurrentBusiness() businessId: string,
    @Body() dto: OpenRouterCredentialDto,
  ): Promise<CredentialOutput> {
    return this.createCredential.execute({
      businessId,
      type: 'openrouter',
      ...openRouterContent(dto),
    });
  }

  @Post('http-header')
  @ApiOperation({ summary: 'Cadastra uma credencial de cabeçalho HTTP' })
  @ApiCreatedResponse({ type: CredentialResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  createHttpHeader(
    @CurrentBusiness() businessId: string,
    @Body() dto: HttpHeaderCredentialDto,
  ): Promise<CredentialOutput> {
    return this.createCredential.execute({
      businessId,
      type: 'http_header',
      ...httpHeaderContent(dto),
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
    @CurrentBusiness() businessId: string,
    @Param('credentialId', ParseUUIDPipe) credentialId: string,
    @Body() dto: EvolutionCredentialDto,
  ): Promise<CredentialOutput> {
    try {
      return await this.replaceCredential.execute({
        businessId,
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
    @CurrentBusiness() businessId: string,
    @Param('credentialId', ParseUUIDPipe) credentialId: string,
    @Body() dto: OpenRouterCredentialDto,
  ): Promise<CredentialOutput> {
    try {
      return await this.replaceCredential.execute({
        businessId,
        credentialId,
        type: 'openrouter',
        ...openRouterContent(dto),
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Put('http-header/:credentialId')
  @ApiOperation({
    summary: 'Troca os dados de uma credencial de cabeçalho HTTP',
  })
  @ApiOkResponse({ type: CredentialResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({
    description: 'Credencial de cabeçalho HTTP não encontrada.',
  })
  async replaceHttpHeader(
    @CurrentBusiness() businessId: string,
    @Param('credentialId', ParseUUIDPipe) credentialId: string,
    @Body() dto: HttpHeaderCredentialDto,
  ): Promise<CredentialOutput> {
    try {
      return await this.replaceCredential.execute({
        businessId,
        credentialId,
        type: 'http_header',
        ...httpHeaderContent(dto),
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
    description:
      'A credencial está em uso por uma conexão, um agente ou uma ferramenta.',
  })
  async remove(
    @CurrentBusiness() businessId: string,
    @Param('credentialId', ParseUUIDPipe) credentialId: string,
  ): Promise<void> {
    try {
      await this.removeCredential.execute({ businessId, credentialId });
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

function httpHeaderContent(dto: HttpHeaderCredentialDto) {
  return {
    name: dto.name,
    settings: { headerName: dto.headerName },
    secrets: { headerValue: dto.headerValue },
  };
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
