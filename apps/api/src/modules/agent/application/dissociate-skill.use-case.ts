import { Injectable } from '@nestjs/common';
import { AgentSkillPort } from './agent-skill.port.js';
import type { AgentSkillInput } from './associate-skill.use-case.js';

@Injectable()
export class DissociateSkill {
  constructor(private readonly agentSkills: AgentSkillPort) {}

  async execute({
    businessId,
    agentId,
    skillId,
  }: AgentSkillInput): Promise<void> {
    await this.agentSkills.dissociate(businessId, agentId, skillId);
  }
}
