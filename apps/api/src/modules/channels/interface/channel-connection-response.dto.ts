import { ApiProperty } from '@nestjs/swagger';
import type { Channel } from '../domain/channel-connection.entity.js';
import type { ChannelConnectionStatus } from '../domain/channel-connection-status.js';
import type {
  ChannelConnectionOutput,
  RegisteredChannelConnection,
} from '../application/register-channel-connection.use-case.js';

export class ChannelConnectionResponseDto implements ChannelConnectionOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['whatsapp'] })
  channel!: Channel;

  @ApiProperty({ example: 'evolution' })
  connector!: string;

  @ApiProperty({
    description: 'Configuração do conector, sem segredos.',
    example: { instanceName: 'store' },
  })
  connectorSettings!: Record<string, unknown>;

  @ApiProperty({
    format: 'uuid',
    description: 'Credencial que dá acesso ao provedor.',
  })
  credentialId!: string;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class RegisteredChannelConnectionResponseDto
  extends ChannelConnectionResponseDto
  implements RegisteredChannelConnection
{
  @ApiProperty({
    description:
      'Token do webhook, mostrado só agora. A Evolution o envia no header x-webhook-token.',
    example: 'ad-wh-…',
  })
  webhookToken!: string;
}

export class ChannelConnectionStatusResponseDto {
  @ApiProperty({ enum: ['connected', 'connecting', 'disconnected'] })
  status!: ChannelConnectionStatus;
}
