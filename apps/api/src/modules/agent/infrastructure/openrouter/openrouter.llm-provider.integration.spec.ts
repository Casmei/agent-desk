import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CredentialWithSecrets } from '../../../credentials/application/find-credential.use-case.js';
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

const credential: CredentialWithSecrets = {
  id: '00000000-0000-7000-8000-0000000000c9',
  type: 'openrouter',
  settings: {},
  secrets: { apiKey: 'sk-or-v1-secret' },
};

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
  usage: {
    prompt_tokens: 194,
    completion_tokens: 12,
    total_tokens: 206,
    cost: 0.0001234,
  },
});

describe('OpenRouterLlmProvider', () => {
  it('sends the model and the messages with the API key of the credential', async () => {
    response = { status: 200, body: completion('Temos sim!') };

    const reply = await new OpenRouterLlmProvider(baseUrl).complete({
      credential,
      tools: [],
      model: 'openai/gpt-4o-mini',
      messages: [
        { role: 'system', content: 'Você atende os clientes da loja.' },
        { role: 'user', content: 'Tem camiseta azul?' },
      ],
    });

    expect(reply).toEqual({
      text: 'Temos sim!',
      toolCalls: [],
      usage: {
        model: 'openai/gpt-4o-mini',
        promptTokens: 194,
        completionTokens: 12,
        costMicroUsd: 123,
      },
    });
    expect(requests[0]?.headers.authorization).toBe('Bearer sk-or-v1-secret');
    expect(requests[0]?.body).toMatchObject({
      model: 'openai/gpt-4o-mini',
      messages: [
        { role: 'system', content: 'Você atende os clientes da loja.' },
        { role: 'user', content: 'Tem camiseta azul?' },
      ],
    });
  });

  it('asks for the reply in the given JSON Schema', async () => {
    response = { status: 200, body: completion('{"parts":[]}') };
    const schema = {
      type: 'object',
      properties: { parts: { type: 'array' } },
      required: ['parts'],
      additionalProperties: false,
    };

    await new OpenRouterLlmProvider(baseUrl).complete({
      credential,
      tools: [],
      model: 'openai/gpt-4o-mini',
      messages: [{ role: 'user', content: 'Tem camiseta azul?' }],
      replyFormat: { name: 'reply', schema },
    });

    expect(requests[0]?.body).toMatchObject({
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'reply', strict: true, schema },
      },
    });
  });

  // Without it OpenRouter may route to a provider that silently ignores the reply format or the tools.
  it('only routes to providers that support every parameter of the request', async () => {
    response = { status: 200, body: completion('{"parts":[]}') };

    await new OpenRouterLlmProvider(baseUrl).complete({
      credential,
      tools: [],
      model: 'deepseek/deepseek-v4.1-flash-1017',
      messages: [{ role: 'user', content: 'Tem camiseta azul?' }],
      replyFormat: { name: 'reply', schema: { type: 'object' } },
    });

    expect(requests[0]?.body).toMatchObject({
      provider: { require_parameters: true },
    });
  });

  it('sends the tools and the tool results, and reads the tool calls of the reply', async () => {
    response = {
      status: 200,
      body: {
        ...completion(''),
        choices: [
          {
            index: 0,
            finish_reason: 'tool_calls',
            message: {
              role: 'assistant',
              content: null,
              tool_calls: [
                {
                  id: 'call-2',
                  type: 'function',
                  function: {
                    name: 'consultar_estoque',
                    arguments: '{"sku":"CAM-VERDE"}',
                  },
                },
              ],
            },
          },
        ],
      },
    };

    const reply = await new OpenRouterLlmProvider(baseUrl).complete({
      credential,
      model: 'openai/gpt-4o-mini',
      tools: [
        {
          name: 'consultar_estoque',
          description: 'Consulta o estoque de um produto pelo SKU.',
          parameters: {
            type: 'object',
            properties: { sku: { type: 'string' } },
          },
        },
      ],
      messages: [
        { role: 'user', content: 'Tem camiseta azul?' },
        {
          role: 'assistant',
          content: '',
          toolCalls: [
            {
              id: 'call-1',
              name: 'consultar_estoque',
              arguments: { sku: 'CAM-AZUL' },
            },
          ],
        },
        { role: 'tool', toolCallId: 'call-1', content: '{"qty":0}' },
      ],
    });

    expect(reply).toMatchObject({
      text: '',
      toolCalls: [
        {
          id: 'call-2',
          name: 'consultar_estoque',
          arguments: { sku: 'CAM-VERDE' },
        },
      ],
    });
    expect(requests[0]?.body).toMatchObject({
      tools: [
        {
          type: 'function',
          function: {
            name: 'consultar_estoque',
            description: 'Consulta o estoque de um produto pelo SKU.',
            parameters: {
              type: 'object',
              properties: { sku: { type: 'string' } },
            },
          },
        },
      ],
      messages: [
        { role: 'user', content: 'Tem camiseta azul?' },
        {
          role: 'assistant',
          content: '',
          tool_calls: [
            {
              id: 'call-1',
              type: 'function',
              function: {
                name: 'consultar_estoque',
                arguments: '{"sku":"CAM-AZUL"}',
              },
            },
          ],
        },
        { role: 'tool', tool_call_id: 'call-1', content: '{"qty":0}' },
      ],
    });
  });

  it('records no cost when OpenRouter does not send one', async () => {
    const { usage: _usage, ...withoutUsage } = completion('Temos sim!');
    response = { status: 200, body: withoutUsage };

    const reply = await new OpenRouterLlmProvider(baseUrl).complete({
      credential,
      model: 'openai/gpt-4o-mini',
      messages: [],
      tools: [],
    });

    expect(reply.usage).toEqual({
      model: 'openai/gpt-4o-mini',
      promptTokens: 0,
      completionTokens: 0,
      costMicroUsd: 0,
    });
  });

  it('fails with a provider error when OpenRouter refuses the call', async () => {
    response = { status: 401, body: { error: { message: 'No auth' } } };

    await expect(
      new OpenRouterLlmProvider(baseUrl).complete({
        credential,
        model: 'x/y',
        messages: [],
        tools: [],
      }),
    ).rejects.toBeInstanceOf(LlmProviderUnavailableError);
  });
});
