import { Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { ForbiddenTermPort } from '../application/forbidden-term.port.js';
import { ForbiddenTerm } from '../domain/forbidden-term.entity.js';
import { forbiddenTerms } from './forbidden-terms.schema.js';

@Injectable()
export class ForbiddenTermRepository implements ForbiddenTermPort {
  constructor(private readonly database: DatabaseClient) {}

  async list(businessId: string): Promise<ForbiddenTerm[]> {
    const rows = await this.database.db
      .select()
      .from(forbiddenTerms)
      .where(eq(forbiddenTerms.businessId, businessId))
      .orderBy(asc(forbiddenTerms.createdAt), asc(forbiddenTerms.id));
    return rows.map((row) => new ForbiddenTerm(row));
  }

  async save(term: ForbiddenTerm): Promise<void> {
    await this.database.db.insert(forbiddenTerms).values({
      id: term.id,
      businessId: term.businessId,
      term: term.term,
      reason: term.reason,
      createdAt: term.createdAt,
      updatedAt: term.updatedAt,
    });
  }

  async remove(businessId: string, id: string): Promise<boolean> {
    const removed = await this.database.db
      .delete(forbiddenTerms)
      .where(
        and(
          eq(forbiddenTerms.businessId, businessId),
          eq(forbiddenTerms.id, id),
        ),
      )
      .returning({ id: forbiddenTerms.id });
    return removed.length > 0;
  }
}
