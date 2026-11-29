import { Injectable } from '@nestjs/common';
import { DrizzleQueryError, eq } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { SecretCipher } from '../../../shared/secret-encryption/secret-cipher.js';
import { CredentialPort } from '../application/credential.port.js';
import { Credential } from '../domain/credential.entity.js';
import { CredentialInUseError } from '../domain/credential-in-use.error.js';
import { credentials } from './credentials.schema.js';

type CredentialRow = typeof credentials.$inferSelect;

// ON DELETE RESTRICT answers restrict_violation, not foreign_key_violation (23503).
const RESTRICT_VIOLATION = '23001';

@Injectable()
export class CredentialRepository implements CredentialPort {
  constructor(
    private readonly database: DatabaseClient,
    private readonly cipher: SecretCipher,
  ) {}

  async list(): Promise<Credential[]> {
    const rows = await this.database.db
      .select()
      .from(credentials)
      .orderBy(credentials.createdAt);
    return rows.map((row) => this.toEntity(row));
  }

  async findById(id: string): Promise<Credential | null> {
    const [row] = await this.database.db
      .select()
      .from(credentials)
      .where(eq(credentials.id, id));
    return row ? this.toEntity(row) : null;
  }

  async save(credential: Credential): Promise<void> {
    const { id, createdAt, ...changes } = this.toRow(credential);
    await this.database.db
      .insert(credentials)
      .values({ id, createdAt, ...changes })
      .onConflictDoUpdate({ target: credentials.id, set: changes });
  }

  async remove(id: string): Promise<void> {
    try {
      await this.database.db.delete(credentials).where(eq(credentials.id, id));
    } catch (error) {
      if (
        error instanceof DrizzleQueryError &&
        error.cause instanceof DatabaseError &&
        error.cause.code === RESTRICT_VIOLATION
      ) {
        throw new CredentialInUseError(id);
      }
      throw error;
    }
  }

  private toRow(credential: Credential): CredentialRow {
    return {
      id: credential.id,
      type: credential.type,
      name: credential.name,
      settings: credential.settings,
      secretsEncrypted: this.cipher.encrypt(JSON.stringify(credential.secrets)),
      createdAt: credential.createdAt,
      updatedAt: credential.updatedAt,
    };
  }

  private toEntity(row: CredentialRow): Credential {
    return new Credential({
      id: row.id,
      type: row.type,
      name: row.name,
      settings: row.settings,
      secrets: JSON.parse(this.cipher.decrypt(row.secretsEncrypted)) as Record<
        string,
        string
      >,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
}
