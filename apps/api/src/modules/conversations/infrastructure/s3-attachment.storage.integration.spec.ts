import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUIDv7 } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { env } from '../../../shared/config/env.js';
import { S3AttachmentStorage } from './s3-attachment.storage.js';

const photo = Buffer.from('jpeg bytes of the realme c71');

describe('S3AttachmentStorage', () => {
  const storage = new S3AttachmentStorage({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  });
  let source: Server;
  let sourceUrl: string;

  beforeAll(async () => {
    await storage.onModuleInit();
    source = createServer((request, response) => {
      if (request.url !== '/realme-c71.jpeg') {
        response.writeHead(400).end('expired');
        return;
      }
      response.writeHead(200, { 'content-type': 'image/jpeg' }).end(photo);
    });
    await new Promise<void>((resolve) => source.listen(0, resolve));
    const { port } = source.address() as AddressInfo;
    sourceUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(() => source.close());

  it('serves the copy of a file through a temporary URL', async () => {
    const key = `test/${randomUUIDv7()}`;

    await storage.copyFrom(`${sourceUrl}/realme-c71.jpeg`, key);
    const response = await fetch(await storage.urlOf(key));

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(Buffer.from(await response.arrayBuffer())).toEqual(photo);
  });

  it('fails when the source URL does not answer with the file', async () => {
    await expect(
      storage.copyFrom(`${sourceUrl}/expired.jpeg`, `test/${randomUUIDv7()}`),
    ).rejects.toThrow();
  });
});
