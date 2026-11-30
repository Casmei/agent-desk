import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import request from 'supertest';
import { env } from '../src/shared/config/env.js';

export interface BusinessSession {
  businessId: string;
  /** The Cookie header of a logged-in user of the business. */
  cookie: string;
}

/** Creates a business with one user through the operator routes and logs the user in. */
export async function createBusinessSession(
  server: Server,
): Promise<BusinessSession> {
  const business = await request(server)
    .post('/businesses')
    .set('x-admin-token', env.ADMIN_TOKEN)
    .send({ name: 'Loja da Ana' })
    .expect(201);
  const email = `ana-${randomUUID()}@loja.com`;
  await request(server)
    .post(`/businesses/${business.body.id}/users`)
    .set('x-admin-token', env.ADMIN_TOKEN)
    .send({ name: 'Ana', email, password: 'a-long-password' })
    .expect(201);

  const login = await request(server)
    .post('/auth/login')
    .send({ email, password: 'a-long-password', remember: true })
    .expect(204);
  const [cookie] = login.get('set-cookie') ?? [];
  return { businessId: business.body.id, cookie: cookie?.split(';')[0] ?? '' };
}
