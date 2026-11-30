import { describe, expect, it } from 'vitest';
import { SendingGuardSettings } from '../domain/sending-guard-settings.entity.js';
import type { SendingGuardSettingsPort } from './sending-guard-settings.port.js';
import { UpdateSendingGuardSettings } from './update-sending-guard-settings.use-case.js';

const businessId = '00000000-0000-7000-8000-00000000b001';

const channelConnectionId = '00000000-0000-7000-8000-000000000001';

function updateWith(stored: SendingGuardSettings | null) {
  const saved: SendingGuardSettings[] = [];
  const settings: SendingGuardSettingsPort = {
    findByChannelConnection: async () => stored,
    save: async (newSettings) => {
      saved.push(newSettings);
    },
  };
  return { update: new UpdateSendingGuardSettings(settings), saved };
}

describe('UpdateSendingGuardSettings', () => {
  it('starts from the defaults when the connection has no settings stored', async () => {
    const { update, saved } = updateWith(null);

    const output = await update.execute({
      businessId,
      channelConnectionId,
      automaticSendingPaused: true,
    });

    expect(saved).toHaveLength(1);
    expect(output).toEqual({
      channelConnectionId,
      automaticSendingPaused: true,
      dailyLimit: 200,
      timeZone: 'America/Sao_Paulo',
    });
  });

  it('changes only the given fields and keeps the stored ones', async () => {
    const stored = SendingGuardSettings.defaults({
      businessId,
      channelConnectionId: channelConnectionId,
    }).update({
      automaticSendingPaused: true,
      timeZone: 'America/Manaus',
    });
    const { update, saved } = updateWith(stored);

    const output = await update.execute({
      businessId,
      channelConnectionId,
      dailyLimit: 50,
    });

    expect(saved[0]?.id).toBe(stored.id);
    expect(output).toEqual({
      channelConnectionId,
      automaticSendingPaused: true,
      dailyLimit: 50,
      timeZone: 'America/Manaus',
    });
  });
});
