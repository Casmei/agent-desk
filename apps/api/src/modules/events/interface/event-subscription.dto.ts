import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  PickType,
} from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import {
  DOMAIN_EVENT_TYPES,
  type DomainEventType,
} from '../../../shared/events/event-publisher.port.js';
import type { EventSubscriptionOutput } from '../application/event-subscription.port.js';
import {
  SUBSCRIPTION_ACTIONS,
  type SubscriptionAction,
} from '../domain/event-subscription.entity.js';

export class CreateEventSubscriptionDto {
  @ApiProperty({ enum: DOMAIN_EVENT_TYPES, example: 'ConversationHandedOff' })
  @IsIn(DOMAIN_EVENT_TYPES)
  eventType!: DomainEventType;

  @ApiProperty({ enum: SUBSCRIPTION_ACTIONS, example: 'webhook' })
  @IsIn(SUBSCRIPTION_ACTIONS)
  action!: SubscriptionAction;

  @ApiPropertyOptional({
    description:
      'Ação webhook (obrigatória nela): URL que recebe o POST do evento.',
    example: 'https://n8n.loja.com/webhook/handoff',
  })
  @ValidateIf((dto: CreateEventSubscriptionDto) => dto.action === 'webhook')
  @IsUrl({ require_tld: false, require_protocol: true })
  @MaxLength(2048)
  url?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Ação webhook: credencial de cabeçalho HTTP (tipo http_header) enviada em cada POST.',
  })
  @IsOptional()
  @IsUUID()
  credentialId?: string;

  @ApiPropertyOptional({
    description:
      'Ação send_channel_message: número que recebe a mensagem, só dígitos, com DDI e DDD.',
    example: '5521977776666',
  })
  @IsOptional()
  @Matches(/^\d{10,15}$/)
  address?: string;

  @ApiPropertyOptional({
    description:
      'Ação send_channel_message (obrigatório nela): texto com variáveis do evento, como {{data.summary}}, {{contact.name}} e {{contact.phone}}.',
    example: 'Uma conversa precisa de você: {{data.summary}}',
  })
  @ValidateIf(
    (dto: CreateEventSubscriptionDto) => dto.action === 'send_channel_message',
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  textTemplate?: string;

  @ApiPropertyOptional({
    description: 'Ouvinte desligado não é executado.',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

// The event and the action are fixed once the subscription exists.
export class UpdateEventSubscriptionDto extends PartialType(
  PickType(CreateEventSubscriptionDto, [
    'url',
    'credentialId',
    'address',
    'textTemplate',
    'enabled',
  ]),
) {}

export class EventSubscriptionResponseDto implements EventSubscriptionOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: DOMAIN_EVENT_TYPES })
  eventType!: DomainEventType;

  @ApiProperty({ enum: SUBSCRIPTION_ACTIONS })
  action!: SubscriptionAction;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Só na ação webhook.',
  })
  url!: string | null;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Só na ação webhook.',
  })
  credentialId!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Só na ação send_channel_message; nulo até ser cadastrado.',
  })
  address!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Só na ação send_channel_message.',
  })
  textTemplate!: string | null;

  @ApiProperty({
    description:
      'Ouvinte do sistema: pode ser editado e desligado, não apagado.',
  })
  system!: boolean;

  @ApiProperty()
  enabled!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
