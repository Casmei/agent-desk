import {
  BadGatewayException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { GetChannelConnectionStatus } from '../application/get-channel-connection-status.use-case.js';
import { ListChannelConnections } from '../application/list-channel-connections.use-case.js';
import {
  RegisterChannelConnection,
  type ChannelConnectionOutput,
  type RegisteredChannelConnection,
} from '../application/register-channel-connection.use-case.js';
import { ChannelConnectionNotFoundError } from '../domain/channel-connection-not-found.error.js';
import type { ChannelConnectionStatus } from '../domain/channel-connection-status.js';
import { ChannelProviderUnavailableError } from '../domain/channel-provider-unavailable.error.js';
import { ConnectionCredentialNotFoundError } from '../domain/connection-credential-not-found.error.js';
import {
  ChannelConnectionResponseDto,
  ChannelConnectionStatusResponseDto,
  RegisteredChannelConnectionResponseDto,
} from './channel-connection-response.dto.js';
import { RegisterEvolutionConnectionDto } from './register-evolution-connection.dto.js';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';

@ApiTags('channel-connections')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('channel-connections')
export class ChannelConnectionsController {
  constructor(
    private readonly registerChannelConnection: RegisterChannelConnection,
    private readonly listChannelConnections: ListChannelConnections,
    private readonly getChannelConnectionStatus: GetChannelConnectionStatus,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista as conexões de canal, sem segredos' })
  @ApiOkResponse({ type: [ChannelConnectionResponseDto] })
  list(
    @CurrentBusiness() businessId: string,
  ): Promise<ChannelConnectionOutput[]> {
    return this.listChannelConnections.execute({ businessId });
  }

  @Get(':id/status')
  @ApiOperation({ summary: 'Consulta o status da conexão no provedor' })
  @ApiOkResponse({ type: ChannelConnectionStatusResponseDto })
  @ApiNotFoundResponse({ description: 'Conexão não encontrada.' })
  @ApiBadGatewayResponse({
    description: 'O provedor não respondeu ou respondeu com erro.',
  })
  async status(
    @CurrentBusiness() businessId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ status: ChannelConnectionStatus }> {
    try {
      return await this.getChannelConnectionStatus.execute({
        businessId,
        connectionId: id,
      });
    } catch (error) {
      if (error instanceof ChannelConnectionNotFoundError) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof ChannelProviderUnavailableError) {
        throw new BadGatewayException(error.message, { cause: error });
      }
      throw error;
    }
  }

  @Post('evolution')
  @ApiOperation({ summary: 'Cadastra uma conexão de WhatsApp pela Evolution' })
  @ApiCreatedResponse({ type: RegisteredChannelConnectionResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({
    description: 'Credencial da Evolution não encontrada.',
  })
  async registerEvolution(
    @CurrentBusiness() businessId: string,
    @Body() dto: RegisterEvolutionConnectionDto,
  ): Promise<RegisteredChannelConnection> {
    try {
      return await this.registerChannelConnection.execute({
        businessId,
        channel: 'whatsapp',
        connector: 'evolution',
        connectorSettings: { instanceName: dto.instanceName },
        credentialId: dto.credentialId,
      });
    } catch (error) {
      if (error instanceof ConnectionCredentialNotFoundError) {
        throw new NotFoundException(error.message);
      }
      throw error;
    }
  }
}
