import { Module } from '@nestjs/common';
import { BusinessPort } from './application/business.port.js';
import { CreateBusiness } from './application/create-business.use-case.js';
import { BusinessRepository } from './infrastructure/business.repository.js';
import { BusinessesController } from './interface/businesses.controller.js';

@Module({
  controllers: [BusinessesController],
  providers: [
    CreateBusiness,
    { provide: BusinessPort, useClass: BusinessRepository },
  ],
})
export class BusinessesModule {}
