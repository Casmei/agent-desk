import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { ListConversationOwnerships } from '../application/list-conversation-ownerships.use-case.js';
import { ListConversations } from '../application/list-conversations.use-case.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import {
  ConversationListPageResponseDto,
  ConversationOwnershipResponseDto,
  ConversationSummaryResponseDto,
  ListConversationsQueryDto,
} from './conversation.dto.js';
import { encodeCursor, positionOf } from './page.dto.js';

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
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista as conversas pela última mensagem, da mais nova para a mais antiga',
  })
  @ApiOkResponse({ type: ConversationListPageResponseDto })
  @ApiBadRequestResponse({ description: 'Filtro, limite ou cursor inválido.' })
  async list(
    @Query() query: ListConversationsQueryDto,
  ): Promise<ConversationListPageResponseDto> {
    const before = positionOf(query.cursor);
    const page = await this.listConversations.execute({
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

  @Get(':conversationId')
  @ApiOperation({
    summary: 'Mostra uma conversa: contato, dono e última mensagem',
  })
  @ApiOkResponse({ type: ConversationSummaryResponseDto })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  async get(
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
  ): Promise<ConversationSummary> {
    try {
      return await this.getConversation.execute({ conversationId });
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
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
  ): Promise<ConversationOwnershipEntry[]> {
    try {
      return await this.listConversationOwnerships.execute({ conversationId });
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
