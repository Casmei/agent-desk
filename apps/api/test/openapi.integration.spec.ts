import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { setupOpenApi } from '../src/shared/openapi/setup-openapi.js';

describe('GET /docs-json', () => {
  let app: INestApplication;
  let document: {
    paths: Record<string, Record<string, { security?: unknown }>>;
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    setupOpenApi(app);
    await app.init();

    const response = await request(app.getHttpServer() as Server)
      .get('/docs-json')
      .expect(200);
    document = response.body;
  });

  afterAll(async () => {
    await app.close();
  });

  it('describes every route', () => {
    expect(Object.keys(document.paths).sort()).toEqual([
      '/agent-runs/insights',
      '/agents',
      '/agents/{agentId}',
      '/agents/{agentId}/skills',
      '/agents/{agentId}/skills/{skillId}',
      '/agents/{agentId}/tools',
      '/agents/{agentId}/tools/{toolId}',
      '/auth/login',
      '/auth/logout',
      '/auth/profile',
      '/businesses',
      '/businesses/{businessId}/users',
      '/channel-connections',
      '/channel-connections/evolution',
      '/channel-connections/{channelConnectionId}/sending-guards',
      '/channel-connections/{id}/status',
      '/conversations',
      '/conversations/insights',
      '/conversations/{conversationId}',
      '/conversations/{conversationId}/messages',
      '/conversations/{conversationId}/ownerships',
      '/conversations/{conversationId}/read',
      '/conversations/{conversationId}/release',
      '/conversations/{conversationId}/takeover',
      '/credentials',
      '/credentials/evolution',
      '/credentials/evolution/{credentialId}',
      '/credentials/http-header',
      '/credentials/http-header/{credentialId}',
      '/credentials/openrouter',
      '/credentials/openrouter/{credentialId}',
      '/credentials/{credentialId}',
      '/event-subscriptions',
      '/event-subscriptions/{subscriptionId}',
      '/forbidden-terms',
      '/forbidden-terms/{forbiddenTermId}',
      '/health',
      '/skills',
      '/skills/{skillId}',
      '/tools',
      '/tools/{toolId}',
      '/usages/insights',
      '/webhooks/evolution/{connectionId}',
    ]);
  });

  it('asks for the credential each route requires', () => {
    expect(document.paths['/health']?.get?.security).toBeUndefined();
    expect(document.paths['/auth/login']?.post?.security).toBeUndefined();
    expect(document.paths['/auth/profile']?.get?.security).toEqual([
      { 'access-token': [] },
    ]);
    expect(document.paths['/channel-connections']?.get?.security).toEqual([
      { 'access-token': [] },
    ]);
    expect(
      document.paths['/channel-connections/evolution']?.post?.security,
    ).toEqual([{ 'access-token': [] }]);
    expect(
      document.paths['/channel-connections/{id}/status']?.get?.security,
    ).toEqual([{ 'access-token': [] }]);
    expect(
      document.paths['/conversations/{conversationId}/messages']?.post
        ?.security,
    ).toEqual([{ 'access-token': [] }]);
    expect(document.paths['/businesses']?.post?.security).toEqual([
      { 'admin-token': [] },
    ]);
    expect(
      document.paths['/businesses/{businessId}/users']?.post?.security,
    ).toEqual([{ 'admin-token': [] }]);
    expect(
      document.paths['/webhooks/evolution/{connectionId}']?.post?.security,
    ).toEqual([{ 'webhook-token': [] }]);
  });
});
