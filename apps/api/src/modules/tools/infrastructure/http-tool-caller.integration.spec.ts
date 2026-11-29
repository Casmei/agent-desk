import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { HttpToolCaller } from './http-tool-caller.js';

// A local HTTP server standing in for the external system the tool calls.
let server: Server;
let baseUrl: string;
let answer: { status: number; body: string; delayMs: number };
const received: {
  method: string | undefined;
  url: string | undefined;
  headers: IncomingHttpHeaders;
  body: string;
}[] = [];

beforeAll(async () => {
  server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    received.push({
      method: req.method,
      url: req.url,
      headers: req.headers,
      body,
    });
    await new Promise((resolve) => setTimeout(resolve, answer.delayMs));
    res.writeHead(answer.status, { 'content-type': 'application/json' });
    res.end(answer.body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

beforeEach(() => {
  received.length = 0;
  answer = { status: 200, body: '{"qty":3}', delayMs: 0 };
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

const caller = new HttpToolCaller(200);

describe('HttpToolCaller', () => {
  it('posts the body as JSON to the URL with the headers', async () => {
    const response = await caller.call({
      method: 'POST',
      url: `${baseUrl}/webhook/estoque`,
      arguments: { sku: 'CAM-AZUL-M' },
      headers: { 'x-api-key': 'stock-secret' },
      body: { tool: 'consultar_estoque', arguments: { sku: 'CAM-AZUL-M' } },
    });

    expect(response).toEqual({ ok: true, body: '{"qty":3}' });
    expect(received[0]).toMatchObject({
      method: 'POST',
      url: '/webhook/estoque',
      headers: {
        'x-api-key': 'stock-secret',
        'content-type': 'application/json',
      },
    });
    expect(JSON.parse(received[0]?.body ?? '')).toEqual({
      tool: 'consultar_estoque',
      arguments: { sku: 'CAM-AZUL-M' },
    });
  });

  it('fills the URL template with the arguments and sends a GET without a body', async () => {
    await caller.call({
      method: 'GET',
      url: `${baseUrl}/estoque/{sku}{?cor}`,
      arguments: { sku: 'CAM AZUL', cor: 'azul' },
      headers: {},
      body: { tool: 'consultar_estoque' },
    });

    expect(received[0]).toMatchObject({
      method: 'GET',
      url: '/estoque/CAM%20AZUL?cor=azul',
      body: '',
    });
  });

  it('reports an HTTP error with its status and body', async () => {
    answer = { status: 503, body: '{"message":"down"}', delayMs: 0 };

    const response = await caller.call({
      method: 'POST',
      url: `${baseUrl}/webhook/estoque`,
      arguments: {},
      headers: {},
      body: {},
    });

    expect(response).toEqual({
      ok: false,
      error: 'HTTP 503',
      body: '{"message":"down"}',
    });
  });

  it('reports a timeout when the system takes longer than the limit', async () => {
    answer = { status: 200, body: '{}', delayMs: 500 };

    const response = await caller.call({
      method: 'POST',
      url: `${baseUrl}/webhook/estoque`,
      arguments: {},
      headers: {},
      body: {},
    });

    expect(response).toEqual({
      ok: false,
      error: 'timed out after 200 ms',
      body: null,
    });
  });

  it('reports a network error when the system is unreachable', async () => {
    const response = await caller.call({
      method: 'POST',
      url: 'http://127.0.0.1:1/webhook',
      arguments: {},
      headers: {},
      body: {},
    });

    expect(response).toEqual({
      ok: false,
      error: expect.stringMatching(/^network error/),
      body: null,
    });
  });
});
