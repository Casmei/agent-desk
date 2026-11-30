import { randomUUIDv7 } from 'node:crypto';

export interface SendingGuardSettingsProps {
  id: string;
  businessId: string;
  channelConnectionId: string;
  automaticSendingPaused: boolean;
  dailyLimit: number;
  timeZone: string;
  createdAt: Date;
  updatedAt: Date;
}

// An absent field keeps the current value, so the HTTP layer can pass optional fields through.
export interface SendingGuardSettingsChanges {
  automaticSendingPaused?: boolean | undefined;
  dailyLimit?: number | undefined;
  timeZone?: string | undefined;
}

export class SendingGuardSettings {
  readonly id: string;
  readonly businessId: string;
  readonly channelConnectionId: string;
  readonly automaticSendingPaused: boolean;
  readonly dailyLimit: number;
  readonly timeZone: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: SendingGuardSettingsProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.channelConnectionId = props.channelConnectionId;
    this.automaticSendingPaused = props.automaticSendingPaused;
    this.dailyLimit = props.dailyLimit;
    this.timeZone = props.timeZone;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static defaults({
    businessId,
    channelConnectionId,
  }: {
    businessId: string;
    channelConnectionId: string;
  }): SendingGuardSettings {
    const now = new Date();
    return new SendingGuardSettings({
      id: randomUUIDv7(),
      businessId,
      channelConnectionId,
      automaticSendingPaused: false,
      dailyLimit: 200,
      timeZone: 'America/Sao_Paulo',
      createdAt: now,
      updatedAt: now,
    });
  }

  update(changes: SendingGuardSettingsChanges): SendingGuardSettings {
    return new SendingGuardSettings({
      id: this.id,
      businessId: this.businessId,
      channelConnectionId: this.channelConnectionId,
      createdAt: this.createdAt,
      automaticSendingPaused:
        changes.automaticSendingPaused ?? this.automaticSendingPaused,
      dailyLimit: changes.dailyLimit ?? this.dailyLimit,
      timeZone: changes.timeZone ?? this.timeZone,
      updatedAt: new Date(),
    });
  }
}
