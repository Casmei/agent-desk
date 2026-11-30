import { Injectable } from '@nestjs/common';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { BusinessPort } from '../application/business.port.js';
import type { Business } from '../domain/business.entity.js';
import { businesses } from './businesses.schema.js';

@Injectable()
export class BusinessRepository implements BusinessPort {
  constructor(private readonly database: DatabaseClient) {}

  async save(business: Business): Promise<void> {
    await this.database.db.insert(businesses).values({
      id: business.id,
      name: business.name,
      createdAt: business.createdAt,
      updatedAt: business.updatedAt,
    });
  }
}
