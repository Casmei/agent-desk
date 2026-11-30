import { describe, expect, it } from 'vitest';
import type {
  CredentialWithSecrets,
  FindCredential,
} from '../../credentials/application/find-credential.use-case.js';
import type { Tool } from '../domain/tool.entity.js';
import { ToolCredentialNotFoundError } from '../domain/tool-credential-not-found.error.js';
import { ToolNameTakenError } from '../domain/tool-name-taken.error.js';
import { CreateTool } from './create-tool.use-case.js';
import type { ToolPort } from './tool.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const headerCredential: CredentialWithSecrets = {
  id: '00000000-0000-7000-8000-0000000000d1',
  type: 'http_header',
  settings: { headerName: 'x-api-key' },
  secrets: { headerValue: 'stock-secret' },
};

const stock = {
  name: 'consultar_estoque',
  description: 'Consulta o estoque de um produto pelo SKU.',
  parameters: {
    type: 'object',
    properties: { sku: { type: 'string' } },
    required: ['sku'],
  },
  method: 'GET' as const,
  url: 'https://erp.loja.com/estoque/{sku}',
};

function createWith() {
  const saved: Tool[] = [];
  const tools: ToolPort = {
    list: async () => [],
    findById: async () => null,
    findByIds: async () => [],
    save: async (tool) => {
      saved.push(tool);
    },
    remove: async () => {},
  };
  // FindCredential answers null for an unknown id or a credential of another type.
  const findCredential = {
    execute: async ({ credentialId }: { credentialId: string }) =>
      credentialId === headerCredential.id ? headerCredential : null,
  } as unknown as FindCredential;
  return { create: new CreateTool(tools, findCredential), saved };
}

describe('CreateTool', () => {
  it('saves the tool pointing to the header credential', async () => {
    const { create, saved } = createWith();

    const output = await create.execute({
      businessId,
      ...stock,
      credentialId: headerCredential.id,
    });

    expect(saved).toHaveLength(1);
    expect(output).toMatchObject({
      ...stock,
      credentialId: headerCredential.id,
    });
  });

  it('refuses the name of the built-in tool', async () => {
    const { create, saved } = createWith();

    await expect(
      create.execute({ businessId, ...stock, name: 'handoff_to_human' }),
    ).rejects.toBeInstanceOf(ToolNameTakenError);
    expect(saved).toHaveLength(0);
  });

  it('fails when the credential is not an http header credential', async () => {
    const { create, saved } = createWith();

    await expect(
      create.execute({
        businessId,
        ...stock,
        credentialId: '00000000-0000-7000-8000-0000000000e1',
      }),
    ).rejects.toBeInstanceOf(ToolCredentialNotFoundError);
    expect(saved).toHaveLength(0);
  });
});
