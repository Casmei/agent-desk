import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { DatabaseModule } from '../../../shared/database/database.module.js';
import { Tool } from '../domain/tool.entity.js';
import { ToolNameTakenError } from '../domain/tool-name-taken.error.js';
import { ToolRepository } from './tool.repository.js';
import { tools } from './tools.schema.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

describe('ToolRepository', () => {
  let app: INestApplication;
  let repository: ToolRepository;
  let database: DatabaseClient;

  const stock = () =>
    Tool.create({
      businessId,
      name: 'consultar_estoque',
      description: 'Consulta o estoque de um produto pelo SKU.',
      parameters: { type: 'object', properties: { sku: { type: 'string' } } },
      method: 'GET',
      url: 'https://erp.loja.com/estoque/{sku}',
    });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [ToolRepository],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    repository = app.get(ToolRepository);
    database = app.get(DatabaseClient);
    await database.db
      .insert(businesses)
      .values({
        id: businessId,
        name: 'Loja',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing();
  });

  beforeEach(async () => {
    await database.db.delete(tools);
  });

  afterAll(async () => {
    await database.db.delete(tools);
    await app.close();
  });

  it('saves a tool and then its changes', async () => {
    const tool = stock();
    await repository.save(tool);

    await repository.save(tool.update({ method: 'POST' }));

    expect(await repository.list(businessId)).toHaveLength(1);
    expect(await repository.findById(businessId, tool.id)).toMatchObject({
      name: 'consultar_estoque',
      method: 'POST',
      parameters: { type: 'object', properties: { sku: { type: 'string' } } },
      credentialId: null,
    });
  });

  it('refuses a name another tool already uses', async () => {
    await repository.save(stock());

    await expect(repository.save(stock())).rejects.toBeInstanceOf(
      ToolNameTakenError,
    );
  });
});
