import { Injectable } from '@nestjs/common';
import {
  type EventSubscriptionOutput,
  EventSubscriptionPort,
  toEventSubscriptionOutput,
} from './event-subscription.port.js';

@Injectable()
export class ListEventSubscriptions {
  constructor(private readonly subscriptions: EventSubscriptionPort) {}

  async execute({
    businessId,
  }: {
    businessId: string;
  }): Promise<EventSubscriptionOutput[]> {
    const subscriptions = await this.subscriptions.list(businessId);
    return subscriptions.map(toEventSubscriptionOutput);
  }
}
