import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { env } from '../src/shared/config/env.js';

const password = 'a-long-password';

describe('/auth', () => {
  let app: INestApplication;
  let server: Server;
  let businessId: string;
  let email: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    server = app.getHttpServer() as Server;
  });

  beforeEach(async () => {
    const business = await request(server)
      .post('/businesses')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ name: 'Loja da Ana' })
      .expect(201);
    businessId = business.body.id;
    // A new email per test, so the login limit of one test does not reach the next.
    email = `ana-${randomUUID()}@loja.com`;
    await request(server)
      .post(`/businesses/${businessId}/users`)
      .set('x-admin-token', env.ADMIN_TOKEN)
      .send({ name: 'Ana', email, password })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
  });

  function logIn(body: Record<string, unknown>) {
    return request(server).post('/auth/login').send(body);
  }

  it('sets the access token in an http-only cookie', async () => {
    const response = await logIn({ email, password, remember: true }).expect(
      204,
    );

    const [cookie] = response.get('set-cookie') ?? [];
    expect(cookie).toMatch(/^access_token=/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=604800');
  });

  it('sets a browser session cookie when the user does not ask to be remembered', async () => {
    const response = await logIn({ email, password, remember: false }).expect(
      204,
    );

    const [cookie] = response.get('set-cookie') ?? [];
    expect(cookie).toMatch(/^access_token=/);
    expect(cookie).not.toContain('Max-Age');
  });

  it('answers 401 for a wrong password', async () => {
    await logIn({ email, password: 'wrong-password', remember: true }).expect(
      401,
    );
  });

  it('shows the profile of the logged-in user', async () => {
    const login = await logIn({ email, password, remember: true }).expect(204);
    const [cookie] = login.get('set-cookie') ?? [];

    const response = await request(server)
      .get('/auth/profile')
      .set('cookie', cookie?.split(';')[0] ?? '')
      .expect(200);

    expect(response.body).toEqual({
      id: expect.any(String),
      businessId,
      name: 'Ana',
      email,
    });
  });

  it('rejects a management route without the access token cookie', async () => {
    await request(server).get('/auth/profile').expect(401);
    await request(server).get('/credentials').expect(401);
  });

  it('no longer opens a management route with the admin token', async () => {
    await request(server)
      .get('/credentials')
      .set('x-admin-token', env.ADMIN_TOKEN)
      .expect(401);
  });

  it('clears the cookie on logout', async () => {
    const response = await request(server).post('/auth/logout').expect(204);

    const [cookie] = response.get('set-cookie') ?? [];
    expect(cookie).toMatch(/^access_token=;/);
  });

  it('answers 429 after 5 login attempts for the same email in a minute', async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await logIn({ email, password: 'wrong-password', remember: true }).expect(
        401,
      );
    }

    await logIn({ email, password, remember: true }).expect(429);
  });
});
