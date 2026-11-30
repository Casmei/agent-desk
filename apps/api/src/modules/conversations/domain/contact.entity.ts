import { randomUUIDv7 } from 'node:crypto';

export interface ContactProps {
  id: string;
  businessId: string;
  channelConnectionId: string;
  address: string;
  channelDetails: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export type NewContact = Pick<
  ContactProps,
  'businessId' | 'channelConnectionId' | 'address' | 'channelDetails'
>;

export class Contact {
  readonly id: string;
  readonly businessId: string;
  readonly channelConnectionId: string;
  readonly address: string;
  readonly channelDetails: Record<string, unknown>;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: ContactProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.channelConnectionId = props.channelConnectionId;
    this.address = props.address;
    this.channelDetails = props.channelDetails;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static create(input: NewContact): Contact {
    const now = new Date();
    return new Contact({
      ...input,
      id: randomUUIDv7(),
      createdAt: now,
      updatedAt: now,
    });
  }
}
