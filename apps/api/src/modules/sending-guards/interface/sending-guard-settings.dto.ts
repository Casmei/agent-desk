import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsTimeZone, Min } from 'class-validator';
import type { SendingGuardSettingsOutput } from '../application/get-sending-guard-settings.use-case.js';
import type { SendingGuardStatusOutput } from '../application/get-sending-guard-status.use-case.js';

export class UpdateSendingGuardSettingsDto {
  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  automaticSendingPaused?: boolean;

  @ApiPropertyOptional({ example: 200, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  dailyLimit?: number;

  @ApiPropertyOptional({ example: 'America/Sao_Paulo' })
  @IsOptional()
  @IsTimeZone()
  timeZone?: string;
}

export class SendingGuardSettingsResponseDto implements SendingGuardSettingsOutput {
  @ApiProperty({ format: 'uuid' })
  channelConnectionId!: string;

  @ApiProperty({ example: false })
  automaticSendingPaused!: boolean;

  @ApiProperty({ example: 200 })
  dailyLimit!: number;

  @ApiProperty({ example: 'America/Sao_Paulo' })
  timeZone!: string;
}

export class SendingGuardStatusResponseDto
  extends SendingGuardSettingsResponseDto
  implements SendingGuardStatusOutput
{
  @ApiProperty({
    example: 312,
    description:
      'Envios automáticos da conexão desde a meia-noite, no fuso das travas.',
  })
  sentToday!: number;
}
