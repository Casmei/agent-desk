import { describe, expect, it } from 'vitest';
import { Skill } from '../domain/skill.entity.js';
import { SkillNotFoundError } from '../domain/skill-not-found.error.js';
import type { SkillPort } from './skill.port.js';
import { UpdateSkill } from './update-skill.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const skill = Skill.create({
  businessId,
  name: 'Política de trocas',
  instructions: 'Trocas em até 7 dias com nota fiscal.',
});

function updateWith(found: Skill | null) {
  const saved: Skill[] = [];
  const skills: SkillPort = {
    list: async () => [],
    findById: async () => found,
    save: async (newSkill) => {
      saved.push(newSkill);
    },
    remove: async () => {},
  };
  return { update: new UpdateSkill(skills), saved };
}

describe('UpdateSkill', () => {
  it('changes only the given fields and keeps the others', async () => {
    const { update, saved } = updateWith(skill);

    const output = await update.execute({
      businessId,
      skillId: skill.id,
      instructions: 'Trocas em até 30 dias com nota fiscal.',
    });

    expect(saved[0]?.id).toBe(skill.id);
    expect(output).toMatchObject({
      name: 'Política de trocas',
      instructions: 'Trocas em até 30 dias com nota fiscal.',
    });
  });

  it('fails when the skill does not exist', async () => {
    const { update, saved } = updateWith(null);

    await expect(
      update.execute({ businessId, skillId: skill.id, name: 'Outra' }),
    ).rejects.toBeInstanceOf(SkillNotFoundError);
    expect(saved).toHaveLength(0);
  });
});
