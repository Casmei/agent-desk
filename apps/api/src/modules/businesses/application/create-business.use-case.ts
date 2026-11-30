import { Injectable, Logger } from '@nestjs/common';
import { Business } from '../domain/business.entity.js';
import { BusinessPort } from './business.port.js';

@Injectable()
export class CreateBusiness {
  private readonly logger = new Logger(CreateBusiness.name);

  constructor(private readonly businesses: BusinessPort) {}

  async execute(input: { name: string }): Promise<Business> {
    const business = Business.register(input);
    await this.businesses.save(business);

    this.logger.log('business created', { businessId: business.id });
    return business;
  }
}
