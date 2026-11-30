import { randomUUIDv7 } from 'node:crypto';

export type CredentialType = 'evolution' | 'openrouter' | 'http_header';

export interface CredentialProps {
  id: string;
  businessId: string;
  type: CredentialType;
  name: string;
  settings: Record<string, unknown>;
  secrets: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

export type CredentialContent = Pick<
  CredentialProps,
  'name' | 'settings' | 'secrets'
>;

export type NewCredential = Pick<CredentialProps, 'businessId' | 'type'> &
  CredentialContent;

export class Credential {
  readonly id: string;
  readonly businessId: string;
  readonly type: CredentialType;
  readonly name: string;
  readonly settings: Record<string, unknown>;
  readonly secrets: Record<string, string>;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: CredentialProps) {
    this.id = props.id;
    this.businessId = props.businessId;
    this.type = props.type;
    this.name = props.name;
    this.settings = props.settings;
    this.secrets = props.secrets;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static register(input: NewCredential): Credential {
    const now = new Date();
    return new Credential({
      ...input,
      id: randomUUIDv7(),
      createdAt: now,
      updatedAt: now,
    });
  }

  replace(content: CredentialContent): Credential {
    return new Credential({
      ...content,
      id: this.id,
      businessId: this.businessId,
      type: this.type,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }
}
