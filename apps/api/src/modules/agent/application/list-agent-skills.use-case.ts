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

  async execute({ agentId }: { agentId: string }): Promise<SkillOutput[]> {
    if (!(await this.agents.findById(agentId))) {
      throw new AgentNotFoundError(agentId);
    }
    const skills = await this.agentSkills.skillsOf(agentId);
    return skills.map(toSkillOutput);
  }
}
