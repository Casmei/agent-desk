import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { Agent } from '../domain/agent.entity.js';
import { AgentRepository } from './agent.repository.js';
import { agents } from './agents.schema.js';

describe('AgentRepository', () => {
  let app: INestApplication;
  let repository: AgentRepository;
  let database: DatabaseClient;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [AgentRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(AgentRepository);
    database = app.get(DatabaseClient);
  });

  beforeEach(async () => {
    await database.db.delete(agents);
  });

  afterAll(async () => {
    await database.db.delete(agents);
    await app.close();
  });

  it('saves a new agent and then its changes', async () => {
    const agent = Agent.create({
      name: 'Atendente da loja',
      model: 'openai/gpt-4o-mini',
      instructions: 'Você atende os clientes da loja.',
    });
    await repository.save(agent);

    await repository.save(agent.update({ historyMessageCount: 40 }));

    expect(await repository.list()).toHaveLength(1);
    expect(await repository.findById(agent.id)).toEqual(
      expect.objectContaining({
        id: agent.id,
        name: 'Atendente da loja',
        historyMessageCount: 40,
        maxIterations: 5,
        maxInterruptions: 3,
      }),
    );
  });
});
