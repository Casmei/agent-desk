import type { Skill } from '../domain/skill.entity.js';

export abstract class SkillPort {
  abstract list(): Promise<Skill[]>;
  abstract findById(id: string): Promise<Skill | null>;
  /** Inserts or updates; fails with SkillNameTakenError when another skill has the name. */
  abstract save(skill: Skill): Promise<void>;
  abstract remove(id: string): Promise<void>;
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
