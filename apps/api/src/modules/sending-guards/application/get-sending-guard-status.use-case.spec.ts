import { describe, expect, it } from 'vitest';
import type { CountAgentMessagesSince } from '../../conversations/application/count-agent-messages-since.use-case.js';
import { startOfDayIn } from '../../../shared/time/start-of-day.js';
import { GetSendingGuardSettings } from './get-sending-guard-settings.use-case.js';
import { GetSendingGuardStatus } from './get-sending-guard-status.use-case.js';
import type { SendingGuardSettingsPort } from './sending-guard-settings.port.js';

const businessId = '00000000-0000-7000-8000-00000000b001';
const channelConnectionId = '00000000-0000-7000-8000-000000000001';

describe('GetSendingGuardStatus', () => {
  it('tells how many automatic messages the connection sent today', async () => {
    const settings: SendingGuardSettingsPort = {
      findByChannelConnection: async () => null,
      save: async () => {},
    };
    const asked: Date[] = [];
    const countAgentMessagesSince = {
      execute: async ({ since }: { since: Date }) => {
        asked.push(since);
        return 312;
      },
    } as unknown as CountAgentMessagesSince;
    const get = new GetSendingGuardStatus(
      new GetSendingGuardSettings(settings),
      countAgentMessagesSince,
    );

    const before = new Date();
    const status = await get.execute({ businessId, channelConnectionId });

    expect(status).toEqual({
      channelConnectionId,
      automaticSendingPaused: false,
      dailyLimit: 200,
      timeZone: 'America/Sao_Paulo',
      sentToday: 312,
    });
    expect(asked).toEqual([startOfDayIn('America/Sao_Paulo', before)]);
  });
});
