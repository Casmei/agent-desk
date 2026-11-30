import {
  createHash,
  randomBytes,
  randomUUIDv7,
  timingSafeEqual,
} from 'node:crypto';

export type Channel = 'whatsapp';

export interface ChannelConnectionProps {
  id: string;
  businessId: string;
  channel: Channel;
  connector: string;
  connectorSettings: Record<string, unknown>;
  credentialId: string;
  webhookTokenHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export type NewChannelConnection = Pick<
  ChannelConnectionProps,
  'businessId' | 'channel' | 'connector' | 'connectorSettings' | 'credentialId'
>;

export class ChannelConnection {
  readonly id: string;
  readonly businessId: string;
  readonly channel: Channel;
  readonly connector: string;
  readonly connectorSettings: Record<string, unknown>;
  readonly credentialId: string;
  readonly webhookTokenHash: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ChannelConnectionProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.channel = props.channel;
    this.connector = props.connector;
    this.connectorSettings = props.connectorSettings;
    this.credentialId = props.credentialId;
    this.webhookTokenHash = props.webhookTokenHash;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static register(input: NewChannelConnection): {
    connection: ChannelConnection;
    webhookToken: string;
  } {
    const webhookToken = `ad-wh-${randomBytes(32).toString('hex')}`;
    const now = new Date();
    const connection = new ChannelConnection({
      ...input,
      id: randomUUIDv7(),
      webhookTokenHash: hashOf(webhookToken),
      createdAt: now,
      updatedAt: now,
    });
    return { connection, webhookToken };
  }

  acceptsWebhookToken(token: string): boolean {
    return timingSafeEqual(
      Buffer.from(hashOf(token)),
      Buffer.from(this.webhookTokenHash),
    );
  }
}

function hashOf(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
