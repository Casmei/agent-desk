import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { Agent } from '../domain/agent.entity.js';
import { Skill } from '../domain/skill.entity.js';
import { AgentSkillRepository } from './agent-skill.repository.js';
import { agentSkills } from './agent-skills.schema.js';
import { AgentRepository } from './agent.repository.js';
import { agents } from './agents.schema.js';
import { SkillRepository } from './skill.repository.js';
import { skills } from './skills.schema.js';

describe('AgentSkillRepository', () => {
  let app: INestApplication;
  let repository: AgentSkillRepository;
  let database: DatabaseClient;
  let agent: Agent;

  async function clearTables() {
    await database.db.delete(agentSkills);
    await database.db.delete(skills);
    await database.db.delete(agents);
  }

  async function aSkill(name: string): Promise<Skill> {
    const skill = Skill.create({
      name,
      instructions: `Instruções de ${name}.`,
    });
    await app.get(SkillRepository).save(skill);
    return skill;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [AgentSkillRepository, AgentRepository, SkillRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(AgentSkillRepository);
    database = app.get(DatabaseClient);
  });

  beforeEach(async () => {
    await clearTables();
    agent = Agent.create({
      name: 'Atendente da loja',
      model: 'openai/gpt-4o-mini',
      instructions: 'Você atende os clientes da loja.',
    });
    await app.get(AgentRepository).save(agent);
  });

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('lists the associated skills in the order they were associated', async () => {
    const hours = await aSkill('Horário');
    const exchanges = await aSkill('Política de trocas');

    await repository.associate(agent.id, exchanges.id);
    await repository.associate(agent.id, hours.id);
    await repository.associate(agent.id, exchanges.id);

    const associated = await repository.skillsOf(agent.id);
    expect(associated.map((skill) => skill.name)).toEqual([
      'Política de trocas',
      'Horário',
    ]);
  });

  it('leaves a dissociated skill out', async () => {
    const exchanges = await aSkill('Política de trocas');
    await repository.associate(agent.id, exchanges.id);

    await repository.dissociate(agent.id, exchanges.id);

    expect(await repository.skillsOf(agent.id)).toEqual([]);
    expect(
      await app.get(SkillRepository).findById(exchanges.id),
    ).not.toBeNull();
  });

  it('drops the association when the skill is removed', async () => {
    const exchanges = await aSkill('Política de trocas');
    await repository.associate(agent.id, exchanges.id);

    await app.get(SkillRepository).remove(exchanges.id);

    expect(await repository.skillsOf(agent.id)).toEqual([]);
  });
});
