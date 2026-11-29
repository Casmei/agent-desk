import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { LlmProviderKeyPort } from '../../application/llm-provider-key.port.js';
import { LlmProviderKey } from '../../domain/llm-provider-key.entity.js';
import { LlmProviderKeyMissingError } from '../../domain/llm-provider-key-missing.error.js';
import { LlmProviderUnavailableError } from '../../domain/llm-provider-unavailable.error.js';
import { OpenRouterLlmProvider } from './openrouter.llm-provider.js';

// A local HTTP server standing in for OpenRouter's chat completions endpoint.
let server: Server;
let baseUrl: string;
let response: { status: number; body: unknown };
const requests: { headers: IncomingHttpHeaders; body: unknown }[] = [];

beforeAll(async () => {
  server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    requests.push({ headers: req.headers, body: JSON.parse(raw) });
    res.writeHead(response.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(response.body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

beforeEach(() => {
  requests.length = 0;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

function providerWith(key: LlmProviderKey | null) {
  const keys: LlmProviderKeyPort = {
    findByProvider: async () => key,
    list: async () => [],
    save: async () => {},
  };
  return new OpenRouterLlmProvider(keys, baseUrl);
}

const storedKey = LlmProviderKey.register({
  provider: 'openrouter',
  apiKey: 'sk-or-v1-secret',
});

const completion = (text: string) => ({
  id: 'gen-1',
  object: 'chat.completion',
  created: 1795800000,
  model: 'openai/gpt-4o-mini',
  choices: [
    {
      index: 0,
      finish_reason: 'stop',
      message: { role: 'assistant', content: text },
    },
  ],
});

describe('OpenRouterLlmProvider', () => {
  it('sends the model and the messages with the stored key and returns the reply', async () => {
    response = { status: 200, body: completion('Temos sim!') };

    const reply = await providerWith(storedKey).complete({
      model: 'openai/gpt-4o-mini',
      messages: [
        { role: 'system', content: 'Você atende os clientes da loja.' },
        { role: 'user', content: 'Tem camiseta azul?' },
      ],
    });

    expect(reply).toEqual({ text: 'Temos sim!' });
    expect(requests[0]?.headers.authorization).toBe('Bearer sk-or-v1-secret');
    expect(requests[0]?.body).toMatchObject({
      model: 'openai/gpt-4o-mini',
      messages: [
        { role: 'system', content: 'Você atende os clientes da loja.' },
        { role: 'user', content: 'Tem camiseta azul?' },
      ],
    });
  });

  it('fails when no OpenRouter key is registered', async () => {
    await expect(
      providerWith(null).complete({ model: 'x/y', messages: [] }),
    ).rejects.toBeInstanceOf(LlmProviderKeyMissingError);
    expect(requests).toHaveLength(0);
  });

  it('fails with a provider error when OpenRouter refuses the call', async () => {
    response = { status: 401, body: { error: { message: 'No auth' } } };

    await expect(
      providerWith(storedKey).complete({ model: 'x/y', messages: [] }),
    ).rejects.toBeInstanceOf(LlmProviderUnavailableError);
  });
});
