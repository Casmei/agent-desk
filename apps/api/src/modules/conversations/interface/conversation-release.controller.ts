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
import { ConversationNeverHadAgentError } from '../domain/conversation-never-had-agent.error.js';
import { ConversationNotFoundError } from '../domain/conversation-not-found.error.js';
import { ReleasedConversationResponseDto } from './release-conversation.dto.js';

@ApiTags('conversations')
@ApiSecurity('admin-token')
@ApiUnauthorizedResponse({
  description: 'Sem o x-admin-token ou com valor errado.',
})
@Controller('conversations')
export class ConversationReleaseController {
  constructor(private readonly releaseConversation: ReleaseConversation) {}

  @Post(':conversationId/release')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Devolve a conversa ao último agente que foi dono dela',
  })
  @ApiOkResponse({ type: ReleasedConversationResponseDto })
  @ApiNotFoundResponse({ description: 'Conversa não encontrada.' })
  @ApiConflictResponse({ description: 'A conversa nunca teve agente.' })
  async release(
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
  ): Promise<ReleasedConversation> {
    try {
      return await this.releaseConversation.execute({ conversationId });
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
