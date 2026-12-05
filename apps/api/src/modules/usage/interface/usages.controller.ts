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
import { GetUsageInsights } from '../application/get-usage-insights.use-case.js';
import { UsageInsightsResponseDto } from './usage-insights.dto.js';

@ApiTags('usages')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('usages')
export class UsagesController {
  constructor(private readonly getUsageInsights: GetUsageInsights) {}

  @Get('insights')
  @ApiOperation({ summary: 'Gasto e tokens do modelo na janela' })
  @ApiOkResponse({ type: UsageInsightsResponseDto })
  @ApiBadRequestResponse({ description: 'Janela inválida.' })
  insights(
    @CurrentBusiness() businessId: string,
    @Query() query: TimeWindowQueryDto,
  ): Promise<UsageInsightsResponseDto> {
    return this.getUsageInsights.execute({
      businessId,
      ...windowOf(query.from, query.to),
    });
  }
}
