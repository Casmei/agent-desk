import { Injectable } from '@nestjs/common';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { AgentSkillPort } from './agent-skill.port.js';
import { AgentPort } from './agent.port.js';
import { type SkillOutput, toSkillOutput } from './skill.port.js';

@Injectable()
export class ListAgentSkills {
  constructor(
    private readonly agents: AgentPort,
    private readonly agentSkills: AgentSkillPort,
  ) {}

  async execute({
    businessId,
    agentId,
  }: {
    businessId: string;
    agentId: string;
  }): Promise<SkillOutput[]> {
    if (!(await this.agents.findById(businessId, agentId))) {
      throw new AgentNotFoundError(agentId);
    }
    const skills = await this.agentSkills.skillsOf(businessId, agentId);
    return skills.map(toSkillOutput);
  }
}
