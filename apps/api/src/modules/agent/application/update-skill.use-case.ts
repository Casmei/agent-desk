import { Injectable } from '@nestjs/common';
import type { SkillChanges } from '../domain/skill.entity.js';
import { SkillNotFoundError } from '../domain/skill-not-found.error.js';
import { type SkillOutput, SkillPort, toSkillOutput } from './skill.port.js';

export interface UpdateSkillInput extends SkillChanges {
  businessId: string;
  skillId: string;
}

@Injectable()
export class UpdateSkill {
  constructor(private readonly skills: SkillPort) {}

  async execute({
    businessId,
    skillId,
    ...changes
  }: UpdateSkillInput): Promise<SkillOutput> {
    const skill = await this.skills.findById(businessId, skillId);
    if (!skill) throw new SkillNotFoundError(skillId);

    const updated = skill.update(changes);
    await this.skills.save(updated);
    return toSkillOutput(updated);
  }
}
