import type { Business } from '../domain/business.entity.js';

export abstract class BusinessPort {
  abstract save(business: Business): Promise<void>;
}
