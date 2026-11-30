import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { DOMAIN_EVENTS_QUEUE, EventPublisher } from './event-publisher.port.js';
import { EventPublisherQueue } from './event-publisher.queue.js';

@Module({
  imports: [BullModule.registerQueue({ name: DOMAIN_EVENTS_QUEUE })],
  providers: [{ provide: EventPublisher, useClass: EventPublisherQueue }],
  exports: [EventPublisher],
})
export class EventPublisherModule {}
