import type { Skill } from '../domain/skill.entity.js';

export abstract class AgentSkillPort {
  /** Does nothing when the skill is already associated. */
  abstract associate(agentId: string, skillId: string): Promise<void>;
  abstract dissociate(agentId: string, skillId: string): Promise<void>;
  /** The associated skills, in the order they were associated. */
  abstract skillsOf(agentId: string): Promise<Skill[]>;
}
