import { randomUUIDv7 } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { AgentSkillPort } from '../application/agent-skill.port.js';
import { Skill } from '../domain/skill.entity.js';
import { agentSkills } from './agent-skills.schema.js';
import { skills } from './skills.schema.js';

@Injectable()
export class AgentSkillRepository implements AgentSkillPort {
  constructor(private readonly database: DatabaseClient) {}

  async associate(
    businessId: string,
    agentId: string,
    skillId: string,
  ): Promise<void> {
    const now = new Date();
    await this.database.db
      .insert(agentSkills)
      .values({
        id: randomUUIDv7(),
        businessId,
        agentId,
        skillId,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({
        target: [agentSkills.agentId, agentSkills.skillId],
      });
  }

  async dissociate(
    businessId: string,
    agentId: string,
    skillId: string,
  ): Promise<void> {
    await this.database.db
      .delete(agentSkills)
      .where(
        and(
          eq(agentSkills.businessId, businessId),
          eq(agentSkills.agentId, agentId),
          eq(agentSkills.skillId, skillId),
        ),
      );
  }

  async skillsOf(businessId: string, agentId: string): Promise<Skill[]> {
    const rows = await this.database.db
      .select({ skill: skills })
      .from(agentSkills)
      .innerJoin(skills, eq(skills.id, agentSkills.skillId))
      .where(
        and(
          eq(agentSkills.businessId, businessId),
          eq(agentSkills.agentId, agentId),
        ),
      )
      .orderBy(asc(agentSkills.createdAt), asc(agentSkills.id));
    return rows.map(({ skill }) => new Skill(skill));
  }
}
