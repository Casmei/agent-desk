import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';
import { CreateForbiddenTerm } from '../application/create-forbidden-term.use-case.js';
import type { ForbiddenTermOutput } from '../application/forbidden-term.port.js';
import { ListForbiddenTerms } from '../application/list-forbidden-terms.use-case.js';
import { RemoveForbiddenTerm } from '../application/remove-forbidden-term.use-case.js';
import { ForbiddenTermNotFoundError } from '../domain/forbidden-term-not-found.error.js';
import {
  CreateForbiddenTermDto,
  ForbiddenTermResponseDto,
} from './forbidden-term.dto.js';

@ApiTags('forbidden-terms')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('forbidden-terms')
export class ForbiddenTermsController {
  constructor(
    private readonly createForbiddenTerm: CreateForbiddenTerm,
    private readonly listForbiddenTerms: ListForbiddenTerms,
    private readonly removeForbiddenTerm: RemoveForbiddenTerm,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista os termos da lista negra' })
  @ApiOkResponse({ type: [ForbiddenTermResponseDto] })
  list(@CurrentBusiness() businessId: string): Promise<ForbiddenTermOutput[]> {
    return this.listForbiddenTerms.execute({ businessId });
  }

  @Post()
  @ApiOperation({ summary: 'Cadastra um termo na lista negra' })
  @ApiCreatedResponse({ type: ForbiddenTermResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  create(
    @CurrentBusiness() businessId: string,
    @Body() dto: CreateForbiddenTermDto,
  ): Promise<ForbiddenTermOutput> {
    return this.createForbiddenTerm.execute({
      businessId,
      term: dto.term,
      reason: dto.reason ?? null,
    });
  }

  @Delete(':forbiddenTermId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove um termo da lista negra' })
  @ApiNoContentResponse({ description: 'Termo removido.' })
  @ApiNotFoundResponse({ description: 'Termo não encontrado.' })
  async remove(
    @CurrentBusiness() businessId: string,
    @Param('forbiddenTermId', ParseUUIDPipe) forbiddenTermId: string,
  ): Promise<void> {
    try {
      await this.removeForbiddenTerm.execute({ businessId, forbiddenTermId });
    } catch (error) {
      if (error instanceof ForbiddenTermNotFoundError) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }
}
