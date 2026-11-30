import type { Skill } from '../domain/skill.entity.js';

export abstract class SkillPort {
  abstract list(businessId: string): Promise<Skill[]>;
  abstract findById(businessId: string, id: string): Promise<Skill | null>;
  /** Inserts or updates; fails with SkillNameTakenError when another skill of the business has the name. */
  abstract save(skill: Skill): Promise<void>;
  abstract remove(businessId: string, id: string): Promise<void>;
}

export type SkillOutput = Pick<
  Skill,
  'id' | 'name' | 'instructions' | 'createdAt' | 'updatedAt'
>;

export function toSkillOutput(skill: Skill): SkillOutput {
  return {
    id: skill.id,
    name: skill.name,
    instructions: skill.instructions,
    createdAt: skill.createdAt,
    updatedAt: skill.updatedAt,
  };
}
