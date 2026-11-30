import { describe, expect, it } from 'vitest';
import { ChannelConnection } from './channel-connection.entity.js';

const newConnection = {
  businessId: '00000000-0000-7000-8000-00000000b001',
  channel: 'whatsapp' as const,
  connector: 'evolution',
  connectorSettings: { instanceName: 'store' },
  credentialId: '0197c4e0-0000-7000-8000-0000000000c1',
};

describe('ChannelConnection', () => {
  it('issues a webhook token and keeps only its hash', () => {
    const { connection, webhookToken } =
      ChannelConnection.register(newConnection);

    expect(webhookToken).toMatch(/^ad-wh-[0-9a-f]{64}$/);
    expect(connection.webhookTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(connection.webhookTokenHash).not.toContain(webhookToken);
  });

  it('accepts the webhook token it issued', () => {
    const { connection, webhookToken } =
      ChannelConnection.register(newConnection);

    expect(connection.acceptsWebhookToken(webhookToken)).toBe(true);
  });

  it('rejects any other webhook token', () => {
    const { connection } = ChannelConnection.register(newConnection);

    expect(connection.acceptsWebhookToken('ad-wh-wrong')).toBe(false);
  });
});
