import {
  Body,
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
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ListConversationMessages } from '../application/list-conversation-messages.use-case.js';
import {
  type MessageOutput,
  SendConversationMessage,
} from '../application/send-conversation-message.use-case.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ConversationMessagePageResponseDto } from './conversation-message.dto.js';
import { encodeCursor, PageQueryDto, positionOf } from './page.dto.js';
import { MessageResponseDto, SendMessageDto } from './send-message.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';

@ApiTags('conversations')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('conversations')
export class ConversationMessagesController {
  constructor(
    private readonly sendConversationMessage: SendConversationMessage,
    private readonly listConversationMessages: ListConversationMessages,
  ) {}

  @Get(':conversationId/messages')
  @ApiOperation({
    summary: 'Lista as mensagens da conversa, da mais nova para a mais antiga',
  })
  @ApiOkResponse({ type: ConversationMessagePageResponseDto })
  @ApiBadRequestResponse({ description: 'Limite ou cursor inválido.' })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  async list(
    @CurrentBusiness() businessId: string,
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
    @Query() query: PageQueryDto,
  ): Promise<ConversationMessagePageResponseDto> {
    const before = positionOf(query.cursor);
    try {
      const page = await this.listConversationMessages.execute({
        businessId,
        conversationId,
        before: before && { sentAt: before.at, id: before.id },
        limit: query.limit,
      });
      const next = page.nextCursor;
      return {
        items: page.items,
        nextCursor: next && encodeCursor({ at: next.sentAt, id: next.id }),
      };
    } catch (error) {
      if (error instanceof ConversationNotFoundError) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }

  @Post(':conversationId/messages')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Envia uma mensagem do humano na conversa (entrega pela fila)',
  })
  @ApiAcceptedResponse({ type: MessageResponseDto })
  @ApiBadRequestResponse({ description: 'Texto vazio ou inválido.' })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  async send(
    @CurrentBusiness() businessId: string,
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
    @Body() dto: SendMessageDto,
  ): Promise<MessageOutput> {
    try {
      return await this.sendConversationMessage.execute({
        businessId,
        conversationId,
        author: 'human',
        text: dto.text,
      });
    } catch (error) {
      if (error instanceof ConversationNotFoundError) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }
}
