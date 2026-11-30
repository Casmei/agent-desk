import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentBusiness } from '../../../shared/auth/current-business.decorator.js';
import { CreateEventSubscription } from '../application/create-event-subscription.use-case.js';
import type { EventSubscriptionOutput } from '../application/event-subscription.port.js';
import { ListEventSubscriptions } from '../application/list-event-subscriptions.use-case.js';
import { RemoveEventSubscription } from '../application/remove-event-subscription.use-case.js';
import { UpdateEventSubscription } from '../application/update-event-subscription.use-case.js';
import { EventSubscriptionNotFoundError } from '../domain/event-subscription-not-found.error.js';
import { SubscriptionCredentialNotFoundError } from '../domain/subscription-credential-not-found.error.js';
import { SubscriptionSettingsMismatchError } from '../domain/subscription-settings-mismatch.error.js';
import { SystemSubscriptionRemovalError } from '../domain/system-subscription-removal.error.js';
import {
  CreateEventSubscriptionDto,
  EventSubscriptionResponseDto,
  UpdateEventSubscriptionDto,
} from './event-subscription.dto.js';

@ApiTags('event-subscriptions')
@ApiSecurity('access-token')
@ApiUnauthorizedResponse({
  description: 'Sem o cookie access_token ou com cookie inválido.',
})
@Controller('event-subscriptions')
export class EventSubscriptionsController {
  constructor(
    private readonly createEventSubscription: CreateEventSubscription,
    private readonly listEventSubscriptions: ListEventSubscriptions,
    private readonly updateEventSubscription: UpdateEventSubscription,
    private readonly removeEventSubscription: RemoveEventSubscription,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista os ouvintes, do mais antigo ao mais novo' })
  @ApiOkResponse({ type: [EventSubscriptionResponseDto] })
  list(
    @CurrentBusiness() businessId: string,
  ): Promise<EventSubscriptionOutput[]> {
    return this.listEventSubscriptions.execute({ businessId });
  }

  @Post()
  @ApiOperation({ summary: 'Cadastra um ouvinte de evento' })
  @ApiCreatedResponse({ type: EventSubscriptionResponseDto })
  @ApiBadRequestResponse({ description: 'Corpo inválido.' })
  @ApiNotFoundResponse({
    description: 'Credencial de cabeçalho HTTP não encontrada.',
  })
  async create(
    @CurrentBusiness() businessId: string,
    @Body() dto: CreateEventSubscriptionDto,
  ): Promise<EventSubscriptionOutput> {
    try {
      return await this.createEventSubscription.execute({
        businessId,
        eventType: dto.eventType,
        settings:
          dto.action === 'webhook'
            ? {
                action: 'webhook',
                url: dto.url ?? '',
                credentialId: dto.credentialId ?? null,
              }
            : {
                action: 'send_channel_message',
                address: dto.address ?? null,
                textTemplate: dto.textTemplate ?? '',
              },
        enabled: dto.enabled,
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Patch(':subscriptionId')
  @ApiOperation({
    summary:
      'Atualiza os campos informados do ouvinte, inclusive ligar e desligar',
  })
  @ApiOkResponse({ type: EventSubscriptionResponseDto })
  @ApiBadRequestResponse({
    description: 'Corpo inválido, ou um campo de outra ação.',
  })
  @ApiNotFoundResponse({
    description: 'Ouvinte ou credencial não encontrados.',
  })
  async update(
    @CurrentBusiness() businessId: string,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Body() dto: UpdateEventSubscriptionDto,
  ): Promise<EventSubscriptionOutput> {
    try {
      return await this.updateEventSubscription.execute({
        businessId,
        subscriptionId,
        url: dto.url,
        credentialId: dto.credentialId,
        address: dto.address,
        textTemplate: dto.textTemplate,
        enabled: dto.enabled,
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Delete(':subscriptionId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove o ouvinte' })
  @ApiNoContentResponse({ description: 'Ouvinte removido.' })
  @ApiNotFoundResponse({ description: 'Ouvinte não encontrado.' })
  @ApiConflictResponse({
    description: 'Ouvinte do sistema: pode ser desligado, não apagado.',
  })
  async remove(
    @CurrentBusiness() businessId: string,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
  ): Promise<void> {
    try {
      await this.removeEventSubscription.execute({
        businessId,
        subscriptionId,
      });
    } catch (error) {
      throw toHttpError(error);
    }
  }
}

function toHttpError(error: unknown): unknown {
  if (
    error instanceof EventSubscriptionNotFoundError ||
    error instanceof SubscriptionCredentialNotFoundError
  ) {
    return new NotFoundException(error.message);
  }
  if (error instanceof SubscriptionSettingsMismatchError) {
    return new BadRequestException(error.message);
  }
  if (error instanceof SystemSubscriptionRemovalError) {
    return new ConflictException(error.message);
  }
  return error;
}
