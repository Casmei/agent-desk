import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { SecretCipher } from '../../../shared/secret-encryption/secret-cipher.js';
import { LlmProviderKeyPort } from '../application/llm-provider-key.port.js';
import { LlmProviderKey } from '../domain/llm-provider-key.entity.js';
import { llmProviderKeys } from './llm-provider-keys.schema.js';

type LlmProviderKeyRow = typeof llmProviderKeys.$inferSelect;

@Injectable()
export class LlmProviderKeyRepository implements LlmProviderKeyPort {
  constructor(
    private readonly database: DatabaseClient,
    private readonly cipher: SecretCipher,
  ) {}

  async findByProvider(provider: string): Promise<LlmProviderKey | null> {
    const [row] = await this.database.db
      .select()
      .from(llmProviderKeys)
      .where(eq(llmProviderKeys.provider, provider));
    return row ? this.toEntity(row) : null;
  }

  async list(): Promise<LlmProviderKey[]> {
    const rows = await this.database.db
      .select()
      .from(llmProviderKeys)
      .orderBy(llmProviderKeys.provider);
    return rows.map((row) => this.toEntity(row));
  }

  async save(key: LlmProviderKey): Promise<void> {
    const row = this.toRow(key);
    await this.database.db
      .insert(llmProviderKeys)
      .values(row)
      .onConflictDoUpdate({
        target: llmProviderKeys.provider,
        set: { apiKeyEncrypted: row.apiKeyEncrypted, updatedAt: row.updatedAt },
      });
  }

  private toRow(key: LlmProviderKey): LlmProviderKeyRow {
    return {
      id: key.id,
      provider: key.provider,
      apiKeyEncrypted: this.cipher.encrypt(key.apiKey),
      createdAt: key.createdAt,
      updatedAt: key.updatedAt,
    };
  }

  private toEntity(row: LlmProviderKeyRow): LlmProviderKey {
    return new LlmProviderKey({
      id: row.id,
      provider: row.provider,
      apiKey: this.cipher.decrypt(row.apiKeyEncrypted),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
}
