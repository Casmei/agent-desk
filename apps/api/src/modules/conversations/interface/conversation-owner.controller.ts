import {
  ConflictException,
  Controller,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  ReleaseConversation,
  type ReleasedConversation,
} from '../application/release-conversation.use-case.js';
import {
  TakeOverConversation,
  type TakenOverConversation,
} from '../application/take-over-conversation.use-case.js';
import { ConversationNeverHadAgentError } from '../domain/conversation-never-had-agent.error.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import {
  ReleasedConversationResponseDto,
  TakenOverConversationResponseDto,
} from './conversation-owner.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';

@ApiTags('conversations')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('conversations')
export class ConversationOwnerController {
  constructor(
    private readonly releaseConversation: ReleaseConversation,
    private readonly takeOverConversation: TakeOverConversation,
  ) {}

  @Post(':conversationId/takeover')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'O humano assume a conversa; o agente fica em silêncio até a devolução',
  })
  @ApiOkResponse({ type: TakenOverConversationResponseDto })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  async takeOver(
    @CurrentBusiness() businessId: string,
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
  ): Promise<TakenOverConversation> {
    try {
      return await this.takeOverConversation.execute({
        businessId,
        conversationId,
      });
    } catch (error) {
      if (error instanceof ConversationNotFoundError) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }

  @Post(':conversationId/release')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Devolve a conversa ao último agente que foi dono dela',
  })
  @ApiOkResponse({ type: ReleasedConversationResponseDto })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  @ApiConflictResponse({ description: 'A conversa nunca teve agente.' })
  async release(
    @CurrentBusiness() businessId: string,
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
  ): Promise<ReleasedConversation> {
    try {
      return await this.releaseConversation.execute({
        businessId,
        conversationId,
      });
    } catch (error) {
      if (error instanceof ConversationNotFoundError) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof ConversationNeverHadAgentError) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }
}
