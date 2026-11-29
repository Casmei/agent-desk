import { Injectable } from '@nestjs/common';
import { type NewSkill, Skill } from '../domain/skill.entity.js';
import { type SkillOutput, SkillPort, toSkillOutput } from './skill.port.js';

@Injectable()
export class CreateSkill {
  constructor(private readonly skills: SkillPort) {}

  async execute(input: NewSkill): Promise<SkillOutput> {
    const skill = Skill.create(input);
    await this.skills.save(skill);
    return toSkillOutput(skill);
  }
}
