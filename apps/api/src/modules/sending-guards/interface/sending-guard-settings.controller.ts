import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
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
import type { SendingGuardSettingsOutput } from '../application/get-sending-guard-settings.use-case.js';
import {
  GetSendingGuardStatus,
  type SendingGuardStatusOutput,
} from '../application/get-sending-guard-status.use-case.js';
import { UpdateSendingGuardSettings } from '../application/update-sending-guard-settings.use-case.js';
import { ChannelConnectionNotFoundError } from '../domain/channel-connection-not-found.error.js';
import {
  SendingGuardSettingsResponseDto,
  SendingGuardStatusResponseDto,
  UpdateSendingGuardSettingsDto,
} from './sending-guard-settings.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';

@ApiTags('sending-guards')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('channel-connections/:channelConnectionId/sending-guards')
export class SendingGuardSettingsController {
  constructor(
    private readonly getSendingGuardStatus: GetSendingGuardStatus,
    private readonly updateSendingGuardSettings: UpdateSendingGuardSettings,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Lê as travas de envio da conexão (padrões, se nunca alteradas) e os envios de hoje',
  })
  @ApiOkResponse({ type: SendingGuardStatusResponseDto })
  get(
    @CurrentBusiness() businessId: string,
    @Param('channelConnectionId', ParseUUIDPipe) channelConnectionId: string,
  ): Promise<SendingGuardStatusOutput> {
    return this.getSendingGuardStatus.execute({
      businessId,
      channelConnectionId,
    });
  }

  @Patch()
  @ApiOperation({
    summary: 'Atualiza a pausa, o limite diário e o fuso da conexão',
  })
  @ApiOkResponse({ type: SendingGuardSettingsResponseDto })
  @ApiBadRequestResponse({
    description: 'Corpo inválido ou fuso desconhecido.',
  })
  @ApiNotFoundResponse({ description: 'Conexão não encontrada.' })
  async update(
    @CurrentBusiness() businessId: string,
    @Param('channelConnectionId', ParseUUIDPipe) channelConnectionId: string,
    @Body() dto: UpdateSendingGuardSettingsDto,
  ): Promise<SendingGuardSettingsOutput> {
    try {
      return await this.updateSendingGuardSettings.execute({
        businessId,
        channelConnectionId,
        automaticSendingPaused: dto.automaticSendingPaused,
        dailyLimit: dto.dailyLimit,
        timeZone: dto.timeZone,
      });
    } catch (error) {
      if (error instanceof ChannelConnectionNotFoundError) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }
}
