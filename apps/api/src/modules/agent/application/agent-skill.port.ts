import type { Skill } from '../domain/skill.entity.js';

export abstract class AgentSkillPort {
  /** Does nothing when the skill is already associated. */
  abstract associate(
    businessId: string,
    agentId: string,
    skillId: string,
  ): Promise<void>;
  abstract dissociate(
    businessId: string,
    agentId: string,
    skillId: string,
  ): Promise<void>;
  /** The associated skills, in the order they were associated. */
  abstract skillsOf(businessId: string, agentId: string): Promise<Skill[]>;
}
