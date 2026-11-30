import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { agentSkills } from '../src/modules/agent/infrastructure/agent-skills.schema.js';
import { agents } from '../src/modules/agent/infrastructure/agents.schema.js';
import { skills } from '../src/modules/agent/infrastructure/skills.schema.js';
import { DatabaseClient } from '../src/shared/database/database-client.js';
import {
  type BusinessSession,
  createBusinessSession,
} from './business-session.js';

describe('/agents/:agentId/skills', () => {
  let app: INestApplication;
  let server: Server;
  let session: BusinessSession;
  let agentId: string;
  let skillId: string;

  const asLoggedInUser = (test: request.Test) =>
    test.set('cookie', session.cookie);

  async function clearTables() {
    const { db } = app.get(DatabaseClient);
    await db.delete(agentSkills);
    await db.delete(skills);
    await db.delete(agents);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
    session = await createBusinessSession(server);
  });

  beforeEach(async () => {
    await clearTables();
    const agent = await asLoggedInUser(request(server).post('/agents'))
      .send({
        name: 'Atendente da loja',
        model: 'openai/gpt-4o-mini',
        instructions: 'Você atende os clientes da loja.',
      })
      .expect(201);
    const skill = await asLoggedInUser(request(server).post('/skills'))
      .send({
        name: 'Política de trocas',
        instructions: 'Trocas em até 7 dias com nota fiscal.',
      })
      .expect(201);
    agentId = agent.body.id;
    skillId = skill.body.id;
  });

  afterAll(async () => {
    await clearTables();
    await app.close();
  });

  it('associates and dissociates a skill', async () => {
    await asLoggedInUser(
      request(server).put(`/agents/${agentId}/skills/${skillId}`),
    ).expect(204);
    const associated = await asLoggedInUser(
      request(server).get(`/agents/${agentId}/skills`),
    ).expect(200);
    await asLoggedInUser(
      request(server).delete(`/agents/${agentId}/skills/${skillId}`),
    ).expect(204);
    const afterDissociation = await asLoggedInUser(
      request(server).get(`/agents/${agentId}/skills`),
    ).expect(200);

    expect(associated.body).toMatchObject([
      { id: skillId, name: 'Política de trocas' },
    ]);
    expect(afterDissociation.body).toEqual([]);
  });

  it('answers 404 for an unknown skill', async () => {
    await asLoggedInUser(
      request(server).put(
        `/agents/${agentId}/skills/0197c4e0-0000-7000-8000-000000000000`,
      ),
    ).expect(404);
  });
});
