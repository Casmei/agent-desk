import { describe, expect, it } from 'vitest';
import type { CredentialPort } from '../../credentials/application/credential.port.js';
import { FindCredential } from '../../credentials/application/find-credential.use-case.js';
import { Credential } from '../../credentials/domain/credential.entity.js';
import type { ChannelConnection } from '../domain/channel-connection.entity.js';
import { ConnectionCredentialNotFoundError } from '../domain/connection-credential-not-found.error.js';
import type { ChannelConnectionPort } from './channel-connection.port.js';
import type { ChannelConnector } from './channel-connector.port.js';
import { RegisterChannelConnection } from './register-channel-connection.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

function credentialOf(type: 'evolution' | 'openrouter'): Credential {
  return Credential.register({
    businessId,
    type,
    name: 'Credencial',
    settings: {},
    secrets: { apiKey: 'evo-api-key-123' },
  });
}

function inputFor(credential: Credential) {
  return {
    businessId,
    channel: 'whatsapp' as const,
    connector: 'evolution',
    credentialId: credential.id,
    connectorSettings: { instanceName: 'store' },
  };
}

function registerWith(credential: Credential) {
  const saved: ChannelConnection[] = [];
  const connections: ChannelConnectionPort = {
    save: async (connection) => {
      saved.push(connection);
    },
    list: async () => [],
    findById: async () => null,
    findForWebhook: async () => null,
  };
  const credentials: CredentialPort = {
    list: async () => [],
    findById: async () => credential,
    save: async () => {},
    remove: async () => {},
  };
  const connector: ChannelConnector = {
    credentialType: 'evolution',
    normalizeInbound: () => ({ kind: 'call' }),
    statusOf: async () => 'connected',
    sendText: async () => ({ externalId: 'unused' }),
    sendImage: async () => ({ externalId: 'unused' }),
  };
  const register = new RegisterChannelConnection(
    connections,
    new FindCredential(credentials),
    connector,
  );
  return { register, saved };
}

describe('RegisterChannelConnection', () => {
  it('registers the connection pointing to the credential', async () => {
    const credential = credentialOf('evolution');
    const { register, saved } = registerWith(credential);

    const output = await register.execute(inputFor(credential));

    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      id: output.id,
      connector: 'evolution',
      credentialId: credential.id,
      connectorSettings: { instanceName: 'store' },
    });
  });

  it('fails when the credential is not an evolution credential', async () => {
    const credential = credentialOf('openrouter');
    const { register, saved } = registerWith(credential);

    await expect(register.execute(inputFor(credential))).rejects.toBeInstanceOf(
      ConnectionCredentialNotFoundError,
    );
    expect(saved).toHaveLength(0);
  });

  it('returns the webhook token issued for the saved connection', async () => {
    const credential = credentialOf('evolution');
    const { register, saved } = registerWith(credential);

    const output = await register.execute(inputFor(credential));

    expect(saved[0]?.acceptsWebhookToken(output.webhookToken)).toBe(true);
  });
});
