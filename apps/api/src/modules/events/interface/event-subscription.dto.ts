import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  PickType,
} from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsUUID,
  IsUrl,
  MaxLength,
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

  @ApiProperty({
    description: 'URL que recebe o POST do evento.',
    example: 'https://n8n.loja.com/webhook/handoff',
  })
  @IsUrl({ require_tld: false, require_protocol: true })
  @MaxLength(2048)
  url!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Credencial de cabeçalho HTTP (tipo http_header) enviada em cada POST.',
  })
  @IsOptional()
  @IsUUID()
  credentialId?: string;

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
  PickType(CreateEventSubscriptionDto, ['url', 'credentialId', 'enabled']),
) {}

export class EventSubscriptionResponseDto implements EventSubscriptionOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: DOMAIN_EVENT_TYPES })
  eventType!: DomainEventType;

  @ApiProperty({ enum: SUBSCRIPTION_ACTIONS })
  action!: SubscriptionAction;

  @ApiProperty()
  url!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  credentialId!: string | null;

  @ApiProperty()
  enabled!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
