import {
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type {
  ConversationOwnershipEntry,
  ConversationSummary,
} from '../application/conversation.port.js';
import { GetConversation } from '../application/get-conversation.use-case.js';
import { GetConversationInsights } from '../application/get-conversation-insights.use-case.js';
import { ListConversationOwnerships } from '../application/list-conversation-ownerships.use-case.js';
import { ListConversations } from '../application/list-conversations.use-case.js';
import { MarkConversationRead } from '../application/mark-conversation-read.use-case.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import {
  ConversationListPageResponseDto,
  ConversationOwnershipResponseDto,
  ConversationSummaryResponseDto,
  ListConversationsQueryDto,
} from './conversation.dto.js';
import {
  ConversationInsightsQueryDto,
  ConversationInsightsResponseDto,
} from './conversation-insights.dto.js';
import { encodeCursor, positionOf } from './page.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';
import { CurrentUserId } from '../../../shared/auth/current-user-id.decorator.js';
import { windowOf } from '../../../shared/time/time-window.dto.js';

@ApiTags('conversations')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('conversations')
export class ConversationsController {
  constructor(
    private readonly listConversations: ListConversations,
    private readonly getConversation: GetConversation,
    private readonly listConversationOwnerships: ListConversationOwnerships,
    private readonly markConversationRead: MarkConversationRead,
    private readonly getConversationInsights: GetConversationInsights,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista as conversas pela última mensagem, da mais nova para a mais antiga',
  })
  @ApiOkResponse({ type: ConversationListPageResponseDto })
  @ApiBadRequestResponse({ description: 'Filtro, limite ou cursor inválido.' })
  async list(
    @CurrentBusiness() businessId: string,
    @CurrentUserId() userId: string,
    @Query() query: ListConversationsQueryDto,
  ): Promise<ConversationListPageResponseDto> {
    const before = positionOf(query.cursor);
    const page = await this.listConversations.execute({
      businessId,
      userId,
      search: query.q ?? null,
      owner: query.owner ?? null,
      before: before && { lastMessageAt: before.at, id: before.id },
      limit: query.limit,
    });
    const next = page.nextCursor;
    return {
      items: page.items,
      nextCursor: next && encodeCursor({ at: next.lastMessageAt, id: next.id }),
    };
  }

  @Get('insights')
  @ApiOperation({
    summary:
      'Indicadores do atendimento numa janela de tempo, para a tela Início',
  })
  @ApiOkResponse({ type: ConversationInsightsResponseDto })
  @ApiBadRequestResponse({
    description: 'Janela, fuso ou agrupamento inválido.',
  })
  insights(
    @CurrentBusiness() businessId: string,
    @Query() query: ConversationInsightsQueryDto,
  ): Promise<ConversationInsightsResponseDto> {
    const window = windowOf(query.from, query.to);
    const previous = windowOf(query.previousFrom, query.previousTo);
    return this.getConversationInsights.execute({
      businessId,
      ...window,
      previousFrom: previous.from,
      previousTo: previous.to,
      timeZone: query.timeZone,
      interval: query.interval,
    });
  }

  @Get(':conversationId')
  @ApiOperation({
    summary: 'Mostra uma conversa: contato, dono e última mensagem',
  })
  @ApiOkResponse({ type: ConversationSummaryResponseDto })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  async get(
    @CurrentBusiness() businessId: string,
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
  ): Promise<ConversationSummary> {
    try {
      return await this.getConversation.execute({ businessId, conversationId });
    } catch (error) {
      throw notFoundOr(error);
    }
  }

  @Post(':conversationId/read')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Marca a conversa como lida pelo usuário logado, até agora',
  })
  @ApiNoContentResponse({ description: 'Conversa marcada como lida.' })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  async markRead(
    @CurrentBusiness() businessId: string,
    @CurrentUserId() userId: string,
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
  ): Promise<void> {
    try {
      await this.markConversationRead.execute({
        businessId,
        conversationId,
        userId,
      });
    } catch (error) {
      throw notFoundOr(error);
    }
  }

  @Get(':conversationId/ownerships')
  @ApiOperation({
    summary: 'Lista as posses da conversa, da mais antiga até a do dono atual',
  })
  @ApiOkResponse({ type: [ConversationOwnershipResponseDto] })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  async ownerships(
    @CurrentBusiness() businessId: string,
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
  ): Promise<ConversationOwnershipEntry[]> {
    try {
      return await this.listConversationOwnerships.execute({
        businessId,
        conversationId,
      });
    } catch (error) {
      throw notFoundOr(error);
    }
  }
}

function notFoundOr(error: unknown): unknown {
  return error instanceof ConversationNotFoundError
    ? new NotFoundException(error.message)
    : error;
}
