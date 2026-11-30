import type { Agent } from './agent.entity.js';
import type { Skill } from './skill.entity.js';

/** The agent instructions followed by each associated skill as a titled section. */
export function agentInstructions(agent: Agent, skills: Skill[]): string {
  return [
    agent.instructions,
    ...skills.flatMap((skill) => [`## ${skill.name}`, skill.instructions]),
  ].join('\n\n');
}
