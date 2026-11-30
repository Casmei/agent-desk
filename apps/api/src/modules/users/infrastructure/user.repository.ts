import { Injectable } from '@nestjs/common';
import { DrizzleQueryError, eq } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { UserPort } from '../application/user.port.js';
import { BusinessNotFoundError } from '../domain/business-not-found.error.js';
import { User } from '../domain/user.entity.js';
import { UserEmailTakenError } from '../domain/user-email-taken.error.js';
import { users } from './users.schema.js';

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';

@Injectable()
export class UserRepository implements UserPort {
  constructor(private readonly database: DatabaseClient) {}

  async save(user: User): Promise<void> {
    try {
      await this.database.db.insert(users).values({
        id: user.id,
        businessId: user.businessId,
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      });
    } catch (error) {
      const code =
        error instanceof DrizzleQueryError &&
        error.cause instanceof DatabaseError
          ? error.cause.code
          : undefined;
      if (code === UNIQUE_VIOLATION) throw new UserEmailTakenError();
      if (code === FOREIGN_KEY_VIOLATION) {
        throw new BusinessNotFoundError(user.businessId);
      }
      throw error;
    }
  }

  async findById(userId: string): Promise<User | null> {
    const [row] = await this.database.db
      .select()
      .from(users)
      .where(eq(users.id, userId));
    return row ? new User(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const [row] = await this.database.db
      .select()
      .from(users)
      .where(eq(users.email, email));
    return row ? new User(row) : null;
  }
}
