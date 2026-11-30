import type { Agent } from './agent.entity.js';
import { REPLY_FORMAT_INSTRUCTION } from './reply-parts.js';
import type { Skill } from './skill.entity.js';

/** The agent instructions, each associated skill as a titled section, and the reply format last so it always applies. */
export function agentInstructions(agent: Agent, skills: Skill[]): string {
  return [
    agent.instructions,
    ...skills.flatMap((skill) => [`## ${skill.name}`, skill.instructions]),
    REPLY_FORMAT_INSTRUCTION,
  ].join('\n\n');
}
