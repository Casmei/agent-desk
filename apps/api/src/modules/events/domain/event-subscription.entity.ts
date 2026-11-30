import { randomUUIDv7 } from 'node:crypto';
import type { DomainEventType } from '../../../shared/events/event-publisher.port.js';
import { SubscriptionSettingsMismatchError } from './subscription-settings-mismatch.error.js';
import { SystemSubscriptionRemovalError } from './system-subscription-removal.error.js';

export const SUBSCRIPTION_ACTIONS = [
  'webhook',
  'send_channel_message',
] as const;

export type SubscriptionAction = (typeof SUBSCRIPTION_ACTIONS)[number];

/** What each action needs; stored as jsonb, so no column is null for the other action. */
export type SubscriptionSettings =
  | {
      action: 'webhook';
      url: string;
      /** An http_header credential sent with every POST. */
      credentialId: string | null;
    }
  | {
      action: 'send_channel_message';
      /** Digits only, with country and area code. Null until someone sets it: nothing is sent. */
      address: string | null;
      /** Text with {{variables}} of the event, such as {{data.summary}} and {{contact.name}}. */
      textTemplate: string;
    };

export interface EventSubscriptionProps {
  id: string;
  businessId: string;
  eventType: DomainEventType;
  settings: SubscriptionSettings;
  /** Comes with the business: it can be edited and turned off, never removed. */
  system: boolean;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewEventSubscription {
  businessId: string;
  eventType: DomainEventType;
  settings: SubscriptionSettings;
  enabled?: boolean | undefined;
}

export interface EventSubscriptionChanges {
  url?: string | undefined;
  credentialId?: string | undefined;
  address?: string | undefined;
  textTemplate?: string | undefined;
  enabled?: boolean | undefined;
}

export const HANDOFF_NOTICE_TEMPLATE =
  'Uma conversa precisa de você.\nCliente: {{contact.name}} {{contact.phone}}\nResumo: {{data.summary}}';

/** EventSubscription: "when event X happens, run action Y". */
export class EventSubscription {
  readonly id: string;
  readonly businessId: string;
  readonly eventType: DomainEventType;
  readonly settings: SubscriptionSettings;
  readonly system: boolean;
  readonly enabled: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: EventSubscriptionProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.eventType = props.eventType;
    this.settings = props.settings;
    this.system = props.system;
    this.enabled = props.enabled;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  get action(): SubscriptionAction {
    return this.settings.action;
  }

  static create(input: NewEventSubscription): EventSubscription {
    return EventSubscription.build({ ...input, system: false });
  }

  /** The system subscription of REQ-EV-05: the handoff notice by WhatsApp. */
  static handoffNotice(businessId: string): EventSubscription {
    return EventSubscription.build({
      businessId,
      eventType: 'ConversationHandedOff',
      settings: {
        action: 'send_channel_message',
        address: null,
        textTemplate: HANDOFF_NOTICE_TEMPLATE,
      },
      system: true,
    });
  }

  update(changes: EventSubscriptionChanges): EventSubscription {
    return new EventSubscription({
      id: this.id,
      businessId: this.businessId,
      eventType: this.eventType,
      settings: this.settingsWith(changes),
      system: this.system,
      enabled: changes.enabled ?? this.enabled,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }

  ensureRemovable(): void {
    if (this.system) throw new SystemSubscriptionRemovalError(this.id);
  }

  private settingsWith(
    changes: EventSubscriptionChanges,
  ): SubscriptionSettings {
    const { settings } = this;
    if (settings.action === 'webhook') {
      if (changes.address !== undefined || changes.textTemplate !== undefined) {
        throw new SubscriptionSettingsMismatchError(settings.action);
      }
      return {
        action: 'webhook',
        url: changes.url ?? settings.url,
        credentialId: changes.credentialId ?? settings.credentialId,
      };
    }
    if (changes.url !== undefined || changes.credentialId !== undefined) {
      throw new SubscriptionSettingsMismatchError(settings.action);
    }
    return {
      action: 'send_channel_message',
      address: changes.address ?? settings.address,
      textTemplate: changes.textTemplate ?? settings.textTemplate,
    };
  }

  private static build(
    input: NewEventSubscription & { system: boolean },
  ): EventSubscription {
    const now = new Date();
    return new EventSubscription({
      id: randomUUIDv7(),
      businessId: input.businessId,
      eventType: input.eventType,
      settings: input.settings,
      system: input.system,
      enabled: input.enabled ?? true,
      createdAt: now,
      updatedAt: now,
    });
  }
}
