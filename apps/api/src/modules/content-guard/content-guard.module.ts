import { Module } from '@nestjs/common';
import { CreateForbiddenTerm } from './application/create-forbidden-term.use-case.js';
import { FindViolatedTerms } from './application/find-violated-terms.use-case.js';
import { ForbiddenTermPort } from './application/forbidden-term.port.js';
import { ListForbiddenTerms } from './application/list-forbidden-terms.use-case.js';
import { RemoveForbiddenTerm } from './application/remove-forbidden-term.use-case.js';
import { ForbiddenTermRepository } from './infrastructure/forbidden-term.repository.js';
import { ForbiddenTermsController } from './interface/forbidden-terms.controller.js';

@Module({
  controllers: [ForbiddenTermsController],
  providers: [
    CreateForbiddenTerm,
    ListForbiddenTerms,
    RemoveForbiddenTerm,
    FindViolatedTerms,
    { provide: ForbiddenTermPort, useClass: ForbiddenTermRepository },
  ],
  exports: [FindViolatedTerms],
})
export class ContentGuardModule {}
