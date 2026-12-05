import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { env } from '../../shared/config/env.js';
import { DOMAIN_EVENTS_QUEUE } from '../../shared/events/event-publisher.port.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { CredentialsModule } from '../credentials/credentials.module.js';
import { ContentGuardModule } from '../content-guard/content-guard.module.js';
import { SendingGuardsModule } from '../sending-guards/sending-guards.module.js';
import { CreateHandoffNotice } from './application/create-handoff-notice.use-case.js';
import { SendChannelMessage } from './application/send-channel-message.use-case.js';
import { CreateEventSubscription } from './application/create-event-subscription.use-case.js';
import { DeliverEvent } from './application/deliver-event.use-case.js';
import {
  EVENT_DELIVERIES_QUEUE,
  EventDeliveryPort,
} from './application/event-delivery.port.js';
import { EventSubscriptionPort } from './application/event-subscription.port.js';
import { ListEventSubscriptions } from './application/list-event-subscriptions.use-case.js';
import { RemoveEventSubscription } from './application/remove-event-subscription.use-case.js';
import { ScheduleEventDeliveries } from './application/schedule-event-deliveries.use-case.js';
import { UpdateEventSubscription } from './application/update-event-subscription.use-case.js';
import { WebhookCaller } from './application/webhook-caller.port.js';
import { EventDeliveryQueue } from './infrastructure/event-delivery.queue.js';
import { EventSubscriptionRepository } from './infrastructure/event-subscription.repository.js';
import { HttpWebhookCaller } from './infrastructure/http-webhook-caller.js';
import { DomainEventsConsumer } from './interface/domain-events.consumer.js';
import { EventDeliveriesConsumer } from './interface/event-deliveries.consumer.js';
import { EventSubscriptionsController } from './interface/event-subscriptions.controller.js';

@Module({
  imports: [
    ConversationsModule,
    CredentialsModule,
    SendingGuardsModule,
    ContentGuardModule,
    BullModule.registerQueue(
      { name: DOMAIN_EVENTS_QUEUE },
      { name: EVENT_DELIVERIES_QUEUE },
    ),
  ],
  controllers: [EventSubscriptionsController],
  providers: [
    CreateEventSubscription,
    ListEventSubscriptions,
    UpdateEventSubscription,
    RemoveEventSubscription,
    ScheduleEventDeliveries,
    DeliverEvent,
    SendChannelMessage,
    CreateHandoffNotice,
    DomainEventsConsumer,
    EventDeliveriesConsumer,
    { provide: EventSubscriptionPort, useClass: EventSubscriptionRepository },
    { provide: EventDeliveryPort, useClass: EventDeliveryQueue },
    {
      provide: WebhookCaller,
      useFactory: () => new HttpWebhookCaller(env.EVENT_WEBHOOK_TIMEOUT_MS),
    },
  ],
  exports: [CreateHandoffNotice],
})
export class EventsModule {}
