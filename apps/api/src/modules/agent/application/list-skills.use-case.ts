import { Injectable } from '@nestjs/common';
import { type SkillOutput, SkillPort, toSkillOutput } from './skill.port.js';

@Injectable()
export class ListSkills {
  constructor(private readonly skills: SkillPort) {}

  async execute({
    businessId,
  }: {
    businessId: string;
  }): Promise<SkillOutput[]> {
    const skills = await this.skills.list(businessId);
    return skills.map(toSkillOutput);
  }
}
