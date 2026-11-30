import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { Skill } from '../domain/skill.entity.js';
import { SkillNameTakenError } from '../domain/skill-name-taken.error.js';
import { SkillRepository } from './skill.repository.js';
import { skills } from './skills.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

describe('SkillRepository', () => {
  let app: INestApplication;
  let repository: SkillRepository;
  let database: DatabaseClient;

  const exchanges = () =>
    Skill.create({
      businessId,
      name: 'Política de trocas',
      instructions: 'Trocas em até 7 dias com nota fiscal.',
    });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [SkillRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(SkillRepository);
    database = app.get(DatabaseClient);
    await database.db
      .insert(businesses)
      .values({
        id: businessId,
        name: 'Loja',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
  });

  beforeEach(async () => {
    await database.db.delete(skills);
  });

  afterAll(async () => {
    await database.db.delete(skills);
    await app.close();
  });

  it('saves a new skill and then its changes', async () => {
    const skill = exchanges();
    await repository.save(skill);

    await repository.save(skill.update({ name: 'Trocas e devoluções' }));

    expect(await repository.list(businessId)).toHaveLength(1);
    expect(await repository.findById(businessId, skill.id)).toMatchObject({
      name: 'Trocas e devoluções',
      instructions: 'Trocas em até 7 dias com nota fiscal.',
    });
  });

  it('refuses a name another skill already uses', async () => {
    await repository.save(exchanges());

    await expect(repository.save(exchanges())).rejects.toBeInstanceOf(
      SkillNameTakenError,
    );
  });

  it('removes a skill', async () => {
    const skill = exchanges();
    await repository.save(skill);

    await repository.remove(businessId, skill.id);

    expect(await repository.findById(businessId, skill.id)).toBeNull();
  });
});
