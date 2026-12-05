import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AgentRunInsightsResponseDto,
  ConversationInsightsResponseDto,
  UsageInsightsResponseDto,
} from '@/api/generated/model';
import { renderAt } from '@/test/render-app';
import { stubFetch } from '@/test/stub-fetch';

// 10:00 in São Paulo.
const now = new Date('2026-12-04T13:00:00Z');

function conversationInsights(
  overrides: Partial<ConversationInsightsResponseDto> = {},
): ConversationInsightsResponseDto {
  return {
    conversations: { current: 148, previous: 132, takenOver: 0 },
    resolvedByAgent: 129,
    handedOff: 19,
    humanTakeovers: 5,
    handoffsByReason: [
      { reason: 'customer_asked_for_human', count: 8 },
      { reason: 'human_takeover', count: 5 },
      { reason: 'agent_cannot_help', count: 3 },
      { reason: 'agent_run_failed', count: 2 },
      { reason: 'daily_limit_reached', count: 1 },
    ],
    messagesByInterval: [
      {
        startsAt: '2026-12-04T11:00:00.000Z',
        contact: 12,
        agent: 10,
        human: 1,
      },
      {
        startsAt: '2026-12-04T12:00:00.000Z',
        contact: 20,
        agent: 16,
        human: 2,
      },
    ],
    awaitingHuman: {
      count: 6,
      oldest: [
        {
          conversationId: 'conversation-1',
          contact: {
            id: 'contact-1',
            address: '100000000000001@lid',
            details: { channel: 'whatsapp', profileName: 'Mariana Souza' },
          },
          reason: 'customer_asked_for_human',
          since: '2026-12-04T12:18:00.000Z',
        },
      ],
    },
    ...overrides,
  };
}

const agentRunInsights: AgentRunInsightsResponseDto = {
  total: 212,
  completed: 171,
  discarded: 36,
  failed: 5,
  discardsByReason: [
    { reason: 'superseded_by_new_message', count: 20 },
    { reason: 'human_takeover', count: 16 },
  ],
};

function usageInsights(
  overrides: Partial<UsageInsightsResponseDto> = {},
): UsageInsightsResponseDto {
  return {
    costMicroUsd: 3_420_000,
    promptTokens: 1_500_000,
    completionTokens: 300_000,
    conversationsWithUsage: 148,
    recordedSince: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

function stubHome({
  conversations = conversationInsights(),
  usages = usageInsights(),
}: {
  conversations?: ConversationInsightsResponseDto;
  usages?: UsageInsightsResponseDto;
} = {}) {
  return stubFetch([
    {
      method: 'GET',
      path: '/auth/profile',
      status: 200,
      body: {
        id: 'user-1',
        businessId: 'business-1',
        name: 'Tiago Castro',
        email: 'tiago@loja.com',
      },
    },
    {
      method: 'GET',
      path: '/channel-connections',
      status: 200,
      body: [{ id: 'connection-1' }],
    },
    {
      method: 'GET',
      path: '/channel-connections/connection-1/status',
      status: 200,
      body: { status: 'connected' },
    },
    {
      method: 'GET',
      path: '/channel-connections/connection-1/sending-guards',
      status: 200,
      body: {
        channelConnectionId: 'connection-1',
        automaticSendingPaused: false,
        dailyLimit: 500,
        timeZone: 'America/Sao_Paulo',
        sentToday: 312,
      },
    },
    {
      method: 'GET',
      path: '/agents',
      status: 200,
      body: [{ id: 'agent-1', spendingLimitPerDayMicroUsd: 10_000_000 }],
    },
    {
      method: 'GET',
      path: '/conversations/insights',
      anyQuery: true,
      status: 200,
      body: conversations,
    },
    {
      method: 'GET',
      path: '/agent-runs/insights',
      anyQuery: true,
      status: 200,
      body: agentRunInsights,
    },
    {
      method: 'GET',
      path: '/usages/insights',
      anyQuery: true,
      status: 200,
      body: usages,
    },
  ]);
}

function card(name: string) {
  return screen.getByRole('region', { name });
}

describe('home screen', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('greets the user and shows the conversation KPIs of today', async () => {
    stubHome();

    renderAt('/');

    // The greeting waits for the profile, the connections and their sending guards in turn.
    expect(
      await screen.findByText('Bom dia, Tiago', undefined, { timeout: 3000 }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Como está o atendimento hoje' }),
    ).toBeTruthy();
    const conversations = await screen.findByRole('region', {
      name: 'Conversas hoje',
    });
    expect(within(conversations).getByText('148')).toBeTruthy();
    expect(within(conversations).getByText('+12% vs. ontem')).toBeTruthy();
    const resolved = card('Respondidas pelo agente');
    expect(within(resolved).getByText('87%')).toBeTruthy();
    expect(within(resolved).getByText('129 de 148 sem humano')).toBeTruthy();
    const handedOff = card('Foram para humano');
    expect(within(handedOff).getByText('19')).toBeTruthy();
    expect(within(handedOff).getByText('6 aguardando agora')).toBeTruthy();
  });

  it('leaves conversations a human took over out of the agent rate', async () => {
    stubHome({
      conversations: conversationInsights({
        conversations: { current: 10, previous: 10, takenOver: 3 },
        resolvedByAgent: 7,
      }),
    });

    renderAt('/');

    const resolved = await screen.findByRole('region', {
      name: 'Respondidas pelo agente',
    });
    expect(await within(resolved).findByText('100%')).toBeTruthy();
    expect(within(resolved).getByText('7 de 7 sem humano')).toBeTruthy();
  });

  it('still loads the insights when the sending guards fail', async () => {
    const fetchMock = stubHome();
    const respond = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      url.endsWith('/sending-guards')
        ? new Response(null, { status: 500 })
        : respond!(url, init),
    );

    renderAt('/');

    expect(await screen.findByText('148')).toBeTruthy();
  });

  it('asks the insights for today in the time zone of the sending guards', async () => {
    const fetchMock = stubHome();

    renderAt('/');
    await screen.findByText('148');

    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    const insights = urls.find((url) =>
      url.includes('/conversations/insights'),
    );
    const query = new URLSearchParams(insights?.split('?')[1]);
    expect(Object.fromEntries(query)).toEqual({
      from: '2026-12-04T03:00:00.000Z',
      to: '2026-12-04T13:00:00.000Z',
      previousFrom: '2026-12-03T03:00:00.000Z',
      previousTo: '2026-12-03T13:00:00.000Z',
      timeZone: 'America/Sao_Paulo',
      interval: 'hour',
    });
  });

  it('shows agent spend against the daily limit', async () => {
    stubHome();

    renderAt('/');

    const spend = await screen.findByRole('region', {
      name: 'Gasto do agente',
    });
    expect(await within(spend).findByText('US$ 3,42')).toBeTruthy();
    expect(within(spend).getByText('de US$ 10,00 por dia')).toBeTruthy();
  });

  it('flags spend recorded only after the period start', async () => {
    stubHome({
      usages: usageInsights({ recordedSince: '2026-12-04T10:00:00.000Z' }),
    });

    renderAt('/');

    const spend = await screen.findByRole('region', {
      name: 'Gasto do agente',
    });
    expect(
      await within(spend).findByText('gasto registrado desde 04/12'),
    ).toBeTruthy();
  });

  it('flags the missing failure reason', async () => {
    stubHome();

    renderAt('/');

    const runs = await screen.findByRole('region', {
      name: 'Execuções do agente',
    });
    expect(await within(runs).findByText('motivo não registrado')).toBeTruthy();
    expect(within(runs).getByText('Respostas enviadas')).toBeTruthy();
    expect(
      within(runs).getByText('nova mensagem, humano assumiu'),
    ).toBeTruthy();
  });

  it('shows a dash instead of a rate when there are no conversations', async () => {
    stubHome({
      conversations: conversationInsights({
        conversations: { current: 0, previous: 0, takenOver: 0 },
        resolvedByAgent: 0,
      }),
      usages: usageInsights({ costMicroUsd: 0, conversationsWithUsage: 0 }),
    });

    renderAt('/');

    const resolved = await screen.findByRole('region', {
      name: 'Respondidas pelo agente',
    });
    expect(await within(resolved).findByText('—')).toBeTruthy();
    expect(screen.getByText('sem base de comparação')).toBeTruthy();
    expect(screen.queryByText(/NaN/)).toBeNull();
  });

  it('switches to 30 days from the URL', async () => {
    const fetchMock = stubHome();

    renderAt('/?period=30d');

    expect(
      await screen.findByRole('region', { name: 'Conversas em 30 dias' }),
    ).toBeTruthy();
    expect(screen.getByText('Mensagens por dia')).toBeTruthy();
    await screen.findByText('148');
    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(
      urls.some(
        (url) =>
          url.includes('/conversations/insights') &&
          url.includes('interval=day'),
      ),
    ).toBe(true);
  });

  it('lists conversations awaiting a human linking to the conversation', async () => {
    stubHome();

    renderAt('/');

    const awaiting = await screen.findByRole('region', {
      name: 'Precisam de você',
    });
    const link = await within(awaiting).findByRole('link', {
      name: /Mariana Souza/,
    });
    expect(link.getAttribute('href')).toBe('/conversations/conversation-1');
    expect(within(awaiting).getByText('há 42 min')).toBeTruthy();
  });

  it('shows human takeovers apart from agent handoffs', async () => {
    stubHome();

    renderAt('/');

    const reasons = await screen.findByRole('region', {
      name: 'Por que foram para humano',
    });
    expect(await within(reasons).findByText('19 handoffs hoje')).toBeTruthy();
    expect(within(reasons).getByText('Você assumiu')).toBeTruthy();
    expect(within(reasons).getByText('Cliente pediu humano')).toBeTruthy();
  });

  it('tells the share of a handoff reason on hover', async () => {
    stubHome();

    renderAt('/');

    const reasons = await screen.findByRole('region', {
      name: 'Por que foram para humano',
    });
    fireEvent.focus(
      await within(reasons).findByRole('img', { name: 'Cliente pediu humano' }),
    );
    expect((await screen.findByRole('tooltip')).textContent).toContain(
      '8 de 19 handoffs (42%)',
    );
  });

  it('tells how many runs sent a reply on hover', async () => {
    stubHome();

    renderAt('/');

    const runs = await screen.findByRole('region', {
      name: 'Execuções do agente',
    });
    fireEvent.focus(
      await within(runs).findByRole('img', { name: 'Respostas enviadas' }),
    );
    expect((await screen.findByRole('tooltip')).textContent).toContain(
      'Respostas enviadas: 171 (81%)',
    );
  });
});
