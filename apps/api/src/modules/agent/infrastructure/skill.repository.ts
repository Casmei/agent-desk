import { Injectable } from '@nestjs/common';
import { DrizzleQueryError, eq } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { SkillPort } from '../application/skill.port.js';
import { Skill } from '../domain/skill.entity.js';
import { SkillNameTakenError } from '../domain/skill-name-taken.error.js';
import { skills } from './skills.schema.js';

type SkillRow = typeof skills.$inferSelect;

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class SkillRepository implements SkillPort {
  constructor(private readonly database: DatabaseClient) {}

  async list(): Promise<Skill[]> {
    const rows = await this.database.db
      .select()
      .from(skills)
      .orderBy(skills.name);
    return rows.map(toEntity);
  }

  async findById(id: string): Promise<Skill | null> {
    const [row] = await this.database.db
      .select()
      .from(skills)
      .where(eq(skills.id, id));
    return row ? toEntity(row) : null;
  }

  async save(skill: Skill): Promise<void> {
    const { id, createdAt, ...changes } = toRow(skill);
    try {
      await this.database.db
        .insert(skills)
        .values({ id, createdAt, ...changes })
        .onConflictDoUpdate({ target: skills.id, set: changes });
    } catch (error) {
      if (
        error instanceof DrizzleQueryError &&
        error.cause instanceof DatabaseError &&
        error.cause.code === UNIQUE_VIOLATION
      ) {
        throw new SkillNameTakenError(skill.name);
      }
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    await this.database.db.delete(skills).where(eq(skills.id, id));
  }
}

function toRow(skill: Skill): SkillRow {
  return {
    id: skill.id,
    name: skill.name,
    instructions: skill.instructions,
    createdAt: skill.createdAt,
    updatedAt: skill.updatedAt,
  };
}

function toEntity(row: SkillRow): Skill {
  return new Skill(row);
}
