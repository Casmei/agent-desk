import { Injectable } from '@nestjs/common';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { SkillNotFoundError } from '../domain/skill-not-found.error.js';
import { AgentSkillPort } from './agent-skill.port.js';
import { AgentPort } from './agent.port.js';
import { SkillPort } from './skill.port.js';

export interface AgentSkillInput {
  agentId: string;
  skillId: string;
}

@Injectable()
export class AssociateSkill {
  constructor(
    private readonly agents: AgentPort,
    private readonly skills: SkillPort,
    private readonly agentSkills: AgentSkillPort,
  ) {}

  async execute({ agentId, skillId }: AgentSkillInput): Promise<void> {
    if (!(await this.agents.findById(agentId))) {
      throw new AgentNotFoundError(agentId);
    }
    if (!(await this.skills.findById(skillId))) {
      throw new SkillNotFoundError(skillId);
    }
    await this.agentSkills.associate(agentId, skillId);
  }
}
