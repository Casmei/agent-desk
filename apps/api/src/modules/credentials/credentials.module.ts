import { Module } from '@nestjs/common';
import { CreateCredential } from './application/create-credential.use-case.js';
import { CredentialPort } from './application/credential.port.js';
import { FindCredential } from './application/find-credential.use-case.js';
import { ListCredentials } from './application/list-credentials.use-case.js';
import { RemoveCredential } from './application/remove-credential.use-case.js';
import { ReplaceCredential } from './application/replace-credential.use-case.js';
import { CredentialRepository } from './infrastructure/credential.repository.js';
import { CredentialsController } from './interface/credentials.controller.js';

@Module({
  controllers: [CredentialsController],
  providers: [
    CreateCredential,
    ListCredentials,
    ReplaceCredential,
    RemoveCredential,
    FindCredential,
    { provide: CredentialPort, useClass: CredentialRepository },
  ],
  exports: [FindCredential],
})
export class CredentialsModule {}
