import { Injectable } from '@nestjs/common';
import { SkillNotFoundError } from '../domain/skill-not-found.error.js';
import { SkillPort } from './skill.port.js';

@Injectable()
export class RemoveSkill {
  constructor(private readonly skills: SkillPort) {}

  async execute({
    businessId,
    skillId,
  }: {
    businessId: string;
    skillId: string;
  }): Promise<void> {
    const skill = await this.skills.findById(businessId, skillId);
    if (!skill) throw new SkillNotFoundError(skillId);

    await this.skills.remove(businessId, skillId);
  }
}
