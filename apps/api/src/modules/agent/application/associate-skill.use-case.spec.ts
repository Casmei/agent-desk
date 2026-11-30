import { describe, expect, it } from 'vitest';
import { Agent } from '../domain/agent.entity.js';
import { AgentNotFoundError } from '../domain/agent-not-found.error.js';
import { Skill } from '../domain/skill.entity.js';
import { SkillNotFoundError } from '../domain/skill-not-found.error.js';
import type { AgentSkillPort } from './agent-skill.port.js';
import type { AgentPort } from './agent.port.js';
import { AssociateSkill } from './associate-skill.use-case.js';
import type { SkillPort } from './skill.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const agent = Agent.create({
  businessId,
  name: 'Atendente da loja',
  model: 'openai/gpt-4o-mini',
  instructions: 'Você atende os clientes da loja.',
});
const skill = Skill.create({
  businessId,
  name: 'Política de trocas',
  instructions: 'Trocas em até 7 dias com nota fiscal.',
});

function associateWith({
  foundAgent,
  foundSkill,
}: {
  foundAgent: Agent | null;
  foundSkill: Skill | null;
}) {
  const associated: { agentId: string; skillId: string }[] = [];
  const agents: AgentPort = {
    list: async () => [],
    findById: async () => foundAgent,
    save: async () => {},
  };
  const skills: SkillPort = {
    list: async () => [],
    findById: async () => foundSkill,
    save: async () => {},
    remove: async () => {},
  };
  const agentSkills: AgentSkillPort = {
    associate: async (_businessId, agentId, skillId) => {
      associated.push({ agentId, skillId });
    },
    dissociate: async () => {},
    skillsOf: async () => [],
  };
  return {
    associate: new AssociateSkill(agents, skills, agentSkills),
    associated,
  };
}

describe('AssociateSkill', () => {
  it('associates the skill with the agent', async () => {
    const { associate, associated } = associateWith({
      foundAgent: agent,
      foundSkill: skill,
    });

    await associate.execute({
      businessId,
      agentId: agent.id,
      skillId: skill.id,
    });

    expect(associated).toEqual([{ agentId: agent.id, skillId: skill.id }]);
  });

  it('fails when the agent does not exist', async () => {
    const { associate, associated } = associateWith({
      foundAgent: null,
      foundSkill: skill,
    });

    await expect(
      associate.execute({ businessId, agentId: agent.id, skillId: skill.id }),
    ).rejects.toBeInstanceOf(AgentNotFoundError);
    expect(associated).toHaveLength(0);
  });

  it('fails when the skill does not exist', async () => {
    const { associate, associated } = associateWith({
      foundAgent: agent,
      foundSkill: null,
    });

    await expect(
      associate.execute({ businessId, agentId: agent.id, skillId: skill.id }),
    ).rejects.toBeInstanceOf(SkillNotFoundError);
    expect(associated).toHaveLength(0);
  });
});
