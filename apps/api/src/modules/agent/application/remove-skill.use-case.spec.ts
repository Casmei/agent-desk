import { describe, expect, it } from 'vitest';
import { Skill } from '../domain/skill.entity.js';
import { SkillNotFoundError } from '../domain/skill-not-found.error.js';
import { RemoveSkill } from './remove-skill.use-case.js';
import type { SkillPort } from './skill.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const skill = Skill.create({
  businessId,
  name: 'Política de trocas',
  instructions: 'Trocas em até 7 dias com nota fiscal.',
});

function removeWith(found: Skill | null) {
  const removed: string[] = [];
  const skills: SkillPort = {
    list: async () => [],
    findById: async () => found,
    save: async () => {},
    remove: async (_businessId, id) => {
      removed.push(id);
    },
  };
  return { remove: new RemoveSkill(skills), removed };
}

describe('RemoveSkill', () => {
  it('removes an existing skill', async () => {
    const { remove, removed } = removeWith(skill);

    await remove.execute({ businessId, skillId: skill.id });

    expect(removed).toEqual([skill.id]);
  });

  it('fails when the skill does not exist', async () => {
    const { remove, removed } = removeWith(null);

    await expect(
      remove.execute({ businessId, skillId: skill.id }),
    ).rejects.toBeInstanceOf(SkillNotFoundError);
    expect(removed).toHaveLength(0);
  });
});
