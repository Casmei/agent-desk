import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ListLlmProviderKeys } from '../application/list-llm-provider-keys.use-case.js';
import type { LlmProviderKeyOutput } from '../application/llm-provider-key.port.js';
import { SaveLlmProviderKey } from '../application/save-llm-provider-key.use-case.js';
import {
  LlmProviderKeyResponseDto,
  SaveLlmProviderKeyDto,
} from './llm-provider-key.dto.js';

@ApiTags('llm-provider-keys')
@ApiSecurity('admin-token')
@ApiUnauthorizedResponse({
  description: 'Sem o x-admin-token ou com valor errado.',
})
@Controller('llm-provider-keys')
export class LlmProviderKeysController {
  constructor(
    private readonly saveLlmProviderKey: SaveLlmProviderKey,
    private readonly listLlmProviderKeys: ListLlmProviderKeys,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lista os provedores de modelo com chave cadastrada, sem a chave',
  })
  @ApiOkResponse({ type: [LlmProviderKeyResponseDto] })
  list(): Promise<LlmProviderKeyOutput[]> {
    return this.listLlmProviderKeys.execute();
  }

  @Put('openrouter')
  @ApiOperation({ summary: 'Cadastra ou troca a chave do OpenRouter' })
  @ApiOkResponse({ type: LlmProviderKeyResponseDto })
  @ApiBadRequestResponse({ description: 'Chave vazia ou inválida.' })
  saveOpenRouter(
    @Body() dto: SaveLlmProviderKeyDto,
  ): Promise<LlmProviderKeyOutput> {
    return this.saveLlmProviderKey.execute({
      provider: 'openrouter',
      apiKey: dto.apiKey,
    });
  }
}
