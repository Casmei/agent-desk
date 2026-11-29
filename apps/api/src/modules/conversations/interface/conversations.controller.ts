import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ListConversations } from '../application/list-conversations.use-case.js';
import {
  ConversationListPageResponseDto,
  decodeCursor,
  encodeCursor,
  ListConversationsQueryDto,
} from './conversation-list.dto.js';

@ApiTags('conversations')
@ApiSecurity('admin-token')
@ApiUnauthorizedResponse({
  description: 'Sem o x-admin-token ou com valor errado.',
})
@Controller('conversations')
export class ConversationsController {
  constructor(private readonly listConversations: ListConversations) {}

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
    const before = query.cursor ? decodeCursor(query.cursor) : null;
    if (query.cursor && !before)
      throw new BadRequestException('Invalid cursor');

    const page = await this.listConversations.execute({
      search: query.q ?? null,
      owner: query.owner ?? null,
      before,
      limit: query.limit,
    });
    return {
      items: page.items,
      nextCursor: page.nextCursor ? encodeCursor(page.nextCursor) : null,
    };
  }
}
