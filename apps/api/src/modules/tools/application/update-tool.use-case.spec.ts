import { describe, expect, it } from 'vitest';
import type { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { Tool } from '../domain/tool.entity.js';
import { ToolNotFoundError } from '../domain/tool-not-found.error.js';
import type { ToolPort } from './tool.port.js';
import { UpdateTool } from './update-tool.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const tool = Tool.create({
  businessId,
  name: 'consultar_estoque',
  description: 'Consulta o estoque de um produto pelo SKU.',
  parameters: { type: 'object', properties: { sku: { type: 'string' } } },
  method: 'GET',
  url: 'https://erp.loja.com/estoque/{sku}',
});

function updateWith(found: Tool | null) {
  const saved: Tool[] = [];
  const tools: ToolPort = {
    list: async () => [],
    findById: async () => found,
    findByIds: async () => [],
    save: async (changed) => {
      saved.push(changed);
    },
    remove: async () => {},
  };
  const findCredential = {
    execute: async () => null,
  } as unknown as FindCredential;
  return { update: new UpdateTool(tools, findCredential), saved };
}

describe('UpdateTool', () => {
  it('changes only the given fields and keeps the others', async () => {
    const { update, saved } = updateWith(tool);

    const output = await update.execute({
      businessId,
      toolId: tool.id,
      method: 'POST',
      url: 'https://n8n.loja.com/webhook/estoque',
    });

    expect(saved[0]?.id).toBe(tool.id);
    expect(output).toMatchObject({
      name: 'consultar_estoque',
      description: 'Consulta o estoque de um produto pelo SKU.',
      method: 'POST',
      url: 'https://n8n.loja.com/webhook/estoque',
    });
  });

  it('fails when the tool does not exist', async () => {
    const { update, saved } = updateWith(null);

    await expect(
      update.execute({ businessId, toolId: tool.id, description: 'Outra' }),
    ).rejects.toBeInstanceOf(ToolNotFoundError);
    expect(saved).toHaveLength(0);
  });
});
