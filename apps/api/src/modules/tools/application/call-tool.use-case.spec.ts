import { describe, expect, it } from 'vitest';
import type {
  CredentialWithSecrets,
  FindCredential,
} from '../../credentials/application/find-credential.use-case.js';
import { Tool } from '../domain/tool.entity.js';
import type { ToolCall } from '../domain/tool-call.entity.js';
import { CallTool } from './call-tool.use-case.js';
import type { ToolCallPort } from './tool-call.port.js';
import type {
  ToolCaller,
  ToolRequest,
  ToolResponse,
} from './tool-caller.port.js';
import type { ToolPort } from './tool.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const headerCredential: CredentialWithSecrets = {
  id: '00000000-0000-7000-8000-0000000000d1',
  type: 'http_header',
  settings: { headerName: 'x-api-key' },
  secrets: { headerValue: 'stock-secret' },
};

const stock = Tool.create({
  businessId,
  name: 'consultar_estoque',
  description: 'Consulta o estoque de um produto pelo SKU.',
  parameters: { type: 'object', properties: { sku: { type: 'string' } } },
  method: 'POST',
  url: 'https://erp.loja.com/estoque',
  credentialId: headerCredential.id,
});

const call = {
  businessId,
  toolId: stock.id,
  arguments: { sku: 'CAM-AZUL-M' },
  agentRunId: '00000000-0000-7000-8000-0000000000a1',
  conversation: { id: '00000000-0000-7000-8000-0000000000a2' },
  contact: {
    id: '00000000-0000-7000-8000-0000000000a3',
    address: '100000000000001@lid',
    name: 'Maria',
  },
};

function callWith(response: ToolResponse) {
  const requests: ToolRequest[] = [];
  const recorded: ToolCall[] = [];
  const tools: ToolPort = {
    list: async () => [],
    findById: async () => stock,
    findByIds: async () => [],
    save: async () => {},
    remove: async () => {},
  };
  const findCredential = {
    execute: async () => headerCredential,
  } as unknown as FindCredential;
  const caller: ToolCaller = {
    call: async (request) => {
      requests.push(request);
      return response;
    },
  };
  const toolCalls: ToolCallPort = {
    save: async (toolCall) => {
      recorded.push(toolCall);
    },
    findByAgentRunIds: async () => [],
  };
  const callTool = new CallTool(tools, findCredential, caller, toolCalls);
  return { callTool, requests, recorded };
}

describe('CallTool', () => {
  it('sends the contract envelope with the credential header', async () => {
    const { callTool, requests } = callWith({ ok: true, body: '{"qty":3}' });

    await callTool.execute(call);

    expect(requests).toEqual([
      {
        method: 'POST',
        url: 'https://erp.loja.com/estoque',
        arguments: { sku: 'CAM-AZUL-M' },
        headers: { 'x-api-key': 'stock-secret' },
        body: {
          tool: 'consultar_estoque',
          arguments: { sku: 'CAM-AZUL-M' },
          conversation: call.conversation,
          contact: call.contact,
        },
      },
    ]);
  });

  it('gives the response body to the model and records the call', async () => {
    const { callTool, recorded } = callWith({ ok: true, body: '{"qty":3}' });

    const result = await callTool.execute(call);

    expect(result).toEqual({ content: '{"qty":3}' });
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({
      agentRunId: call.agentRunId,
      toolId: stock.id,
      toolName: 'consultar_estoque',
      arguments: { sku: 'CAM-AZUL-M' },
      status: 'succeeded',
      response: '{"qty":3}',
      error: null,
    });
    expect(recorded[0]?.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('gives the model a clear error and records it when the call fails', async () => {
    const { callTool, recorded } = callWith({
      ok: false,
      error: 'timed out after 10000 ms',
      body: null,
    });

    const result = await callTool.execute(call);

    expect(result).toEqual({
      content: JSON.stringify({ error: 'timed out after 10000 ms' }),
    });
    expect(recorded[0]).toMatchObject({
      status: 'failed',
      response: null,
      error: 'timed out after 10000 ms',
    });
  });
});
