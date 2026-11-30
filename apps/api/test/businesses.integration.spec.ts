import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { env } from '../src/shared/config/env.js';
import { createBusinessSession } from './business-session.js';

describe('/businesses', () => {
  let app: INestApplication;
  let server: Server;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app.close();
  });

  async function createBusiness(): Promise<string> {
    const response = await request(server)
      .post('/businesses')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ name: 'Loja da Ana' })
      .expect(201);
    return response.body.id;
  }

  it('rejects creating a business without the admin token', async () => {
    await request(server)
      .post('/businesses')
      .send({ name: 'Loja da Ana' })
      .expect(401);
  });

  it('rejects creating a business with a logged-in user instead of the admin token', async () => {
    const { cookie } = await createBusinessSession(server);

    await request(server)
      .post('/businesses')
      .set('cookie', cookie)
      .send({ name: 'Outra loja' })
      .expect(401);
  });

  it('creates a business', async () => {
    const response = await request(server)
      .post('/businesses')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ name: 'Loja da Ana' })
      .expect(201);

    expect(response.body).toMatchObject({
      id: expect.any(String),
      name: 'Loja da Ana',
    });
  });

  it('creates a user of the business without returning the password', async () => {
    const businessId = await createBusiness();
    const email = `Ana-${randomUUID()}@Loja.com`;

    const response = await request(server)
      .post(`/businesses/${businessId}/users`)
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ name: 'Ana', email, password: 'a-long-password' })
      .expect(201);

    expect(response.body).toMatchObject({
      id: expect.any(String),
      businessId,
      name: 'Ana',
      email: email.toLowerCase(),
    });
    expect(response.text).not.toContain('a-long-password');
    expect(response.text).not.toContain('argon2');
  });

  it('answers 409 when the email is already taken', async () => {
    const businessId = await createBusiness();
    const email = `ana-${randomUUID()}@loja.com`;
    const user = { name: 'Ana', email, password: 'a-long-password' };
    await request(server)
      .post(`/businesses/${businessId}/users`)
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send(user)
      .expect(201);

    await request(server)
      .post(`/businesses/${businessId}/users`)
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ ...user, email: email.toUpperCase() })
      .expect(409);
  });

  it('answers 404 when the business does not exist', async () => {
    await request(server)
      .post('/businesses/0198c2a0-0000-7000-8000-000000000000/users')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ name: 'Ana', email: 'ana@loja.com', password: 'a-long-password' })
      .expect(404);
  });

  it('rejects a password shorter than 8 characters', async () => {
    const businessId = await createBusiness();

    await request(server)
      .post(`/businesses/${businessId}/users`)
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ name: 'Ana', email: 'ana@loja.com', password: 'short' })
      .expect(400);
  });
});
