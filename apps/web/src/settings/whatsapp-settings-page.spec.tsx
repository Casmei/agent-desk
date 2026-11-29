import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render-with-providers';
import { stubFetch } from '@/test/stub-fetch';
import { WhatsappSettingsPage } from './whatsapp-settings-page';

const connection = {
  id: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  channel: 'whatsapp',
  connector: 'evolution',
  connectorSettings: {
    baseUrl: 'http://evolution:8080',
    instanceName: 'store',
  },
  createdAt: '2026-11-28T10:00:00.000Z',
  updatedAt: '2026-11-28T10:00:00.000Z',
};

describe('WhatsappSettingsPage', () => {
  it('shows the registered connection, its status and webhook URL', async () => {
    stubFetch([
      {
        method: 'GET',
        path: '/channel-connections',
        status: 200,
        body: [connection],
      },
      {
        method: 'GET',
        path: `/channel-connections/${connection.id}/status`,
        status: 200,
        body: { status: 'connected' },
      },
    ]);

    renderWithProviders(<WhatsappSettingsPage />);

    expect(
      await screen.findByText('store está conectada pela Evolution API'),
    ).toBeTruthy();
    expect(
      (screen.getByLabelText('URL da Evolution') as HTMLInputElement).value,
    ).toBe('http://evolution:8080');
    expect(
      screen.getByText(new RegExp(`/webhooks/evolution/${connection.id}$`)),
    ).toBeTruthy();
  });

  it('warns when the Evolution does not answer the status check', async () => {
    stubFetch([
      {
        method: 'GET',
        path: '/channel-connections',
        status: 200,
        body: [connection],
      },
      {
        method: 'GET',
        path: `/channel-connections/${connection.id}/status`,
        status: 502,
      },
    ]);

    renderWithProviders(<WhatsappSettingsPage />);

    expect(
      await screen.findByText('Verificando a conexão de store…'),
    ).toBeTruthy();
    expect(await screen.findByText('store não respondeu')).toBeTruthy();
  });

  it('registers the Evolution connection and shows the webhook token once', async () => {
    const fetchMock = stubFetch([
      { method: 'GET', path: '/channel-connections', status: 200, body: [] },
      {
        method: 'POST',
        path: '/channel-connections/evolution',
        status: 201,
        body: { ...connection, webhookToken: 'ad-wh-secret' },
      },
      {
        method: 'GET',
        path: `/channel-connections/${connection.id}/status`,
        status: 200,
        body: { status: 'connecting' },
      },
    ]);
    renderWithProviders(<WhatsappSettingsPage />);

    fireEvent.change(await screen.findByLabelText('URL da Evolution'), {
      target: { value: 'http://evolution:8080' },
    });
    fireEvent.change(screen.getByLabelText('Nome da instância'), {
      target: { value: 'store' },
    });
    fireEvent.change(screen.getByLabelText('Chave da API'), {
      target: { value: 'evo-key' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar e testar' }));

    expect(await screen.findByText('ad-wh-secret')).toBeTruthy();
    const post = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'POST',
    )!;
    expect(JSON.parse(post[1]!.body as string)).toEqual({
      baseUrl: 'http://evolution:8080',
      instanceName: 'store',
      apiKey: 'evo-key',
    });
    await vi.waitFor(() =>
      expect(
        screen.getByText('store está conectando pela Evolution API'),
      ).toBeTruthy(),
    );
  });
});
