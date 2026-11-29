import { randomUUIDv7 } from 'node:crypto';

export interface LlmProviderKeyProps {
  id: string;
  provider: string;
  apiKey: string;
  createdAt: Date;
  updatedAt: Date;
}

export class LlmProviderKey {
  readonly id: string;
  readonly provider: string;
  readonly apiKey: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props: LlmProviderKeyProps) {
    this.id = props.id;
    this.provider = props.provider;
    this.apiKey = props.apiKey;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  static register(
    input: Pick<LlmProviderKeyProps, 'provider' | 'apiKey'>,
  ): LlmProviderKey {
    const now = new Date();
    return new LlmProviderKey({
      ...input,
      id: randomUUIDv7(),
      createdAt: now,
      updatedAt: now,
    });
  }

  replaceApiKey(apiKey: string): LlmProviderKey {
    return new LlmProviderKey({
      id: this.id,
      provider: this.provider,
      apiKey,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }
}
