import {
  Body,
  Controller,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  type MessageOutput,
  SendConversationMessage,
} from '../application/send-conversation-message.use-case.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { MessageResponseDto, SendMessageDto } from './send-message.dto.js';

@ApiTags('conversations')
@ApiSecurity('admin-token')
@ApiUnauthorizedResponse({
  description: 'Sem o x-admin-token ou com valor errado.',
})
@Controller('conversations')
export class ConversationMessagesController {
  constructor(
    private readonly sendConversationMessage: SendConversationMessage,
  ) {}

  @Post(':conversationId/messages')
  @HttpCode(202)
  @ApiOperation({
    summary: 'Envia uma mensagem do humano na conversa (entrega pela fila)',
  })
  @ApiAcceptedResponse({ type: MessageResponseDto })
  @ApiBadRequestResponse({ description: 'Texto vazio ou inválido.' })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  async send(
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
    @Body() dto: SendMessageDto,
  ): Promise<MessageOutput> {
    try {
      return await this.sendConversationMessage.execute({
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
