import { describe, expect, it } from 'vitest';
import { GetSendingGuardSettings } from './get-sending-guard-settings.use-case.js';
import type { SendingGuardSettingsPort } from './sending-guard-settings.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

describe('GetSendingGuardSettings', () => {
  it('returns the defaults when the connection has no settings stored', async () => {
    const settings: SendingGuardSettingsPort = {
      findByChannelConnection: async () => null,
      save: async () => {},
    };
    const get = new GetSendingGuardSettings(settings);

    const output = await get.execute({
      businessId,
      channelConnectionId: '00000000-0000-7000-8000-000000000001',
    });

    expect(output).toEqual({
      channelConnectionId: '00000000-0000-7000-8000-000000000001',
      automaticSendingPaused: false,
      dailyLimit: 200,
      timeZone: 'America/Sao_Paulo',
    });
  });
});
