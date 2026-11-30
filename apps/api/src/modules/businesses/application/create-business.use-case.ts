import { Injectable, Logger } from '@nestjs/common';
import { CreateHandoffNotice } from '../../events/application/create-handoff-notice.use-case.js';
import { Business } from '../domain/business.entity.js';
import { BusinessPort } from './business.port.js';

@Injectable()
export class CreateBusiness {
  private readonly logger = new Logger(CreateBusiness.name);

  constructor(
    private readonly businesses: BusinessPort,
    private readonly createHandoffNotice: CreateHandoffNotice,
  ) {}

  async execute(input: { name: string }): Promise<Business> {
    const business = Business.register(input);
    await this.businesses.save(business);
    await this.createHandoffNotice.execute({ businessId: business.id });

    this.logger.log('business created', { businessId: business.id });
    return business;
  }
}
