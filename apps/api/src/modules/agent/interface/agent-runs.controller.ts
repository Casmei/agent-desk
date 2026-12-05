import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';
import {
  TimeWindowQueryDto,
  windowOf,
} from '../../../shared/time/time-window.dto.js';
import { GetAgentRunInsights } from '../application/get-agent-run-insights.use-case.js';
import { AgentRunInsightsResponseDto } from './agent-run-insights.dto.js';

@ApiTags('agent-runs')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('agent-runs')
export class AgentRunsController {
  constructor(private readonly getAgentRunInsights: GetAgentRunInsights) {}

  @Get('insights')
  @ApiOperation({
    summary: 'Como terminaram as execuções do agente iniciadas na janela',
  })
  @ApiOkResponse({ type: AgentRunInsightsResponseDto })
  @ApiBadRequestResponse({ description: 'Janela inválida.' })
  insights(
    @CurrentBusiness() businessId: string,
    @Query() query: TimeWindowQueryDto,
  ): Promise<AgentRunInsightsResponseDto> {
    return this.getAgentRunInsights.execute({
      businessId,
      ...windowOf(query.from, query.to),
    });
  }
}
