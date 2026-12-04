import { act, fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ConversationListItemResponseDto,
  ConversationMessageResponseDto,
  ConversationOwnerResponseDto,
  ConversationSummaryResponseDto,
} from '@/api/generated/model';
import { renderAt } from '@/test/render-app';
import { stubFetch } from '@/test/stub-fetch';

const agentId = '00000000-0000-7000-8000-0000000000a1';
const conversationId = '00000000-0000-7000-8000-0000000000c1';

const otherConversationId = '00000000-0000-7000-8000-0000000000c2';

function aSummary(
  owner: ConversationOwnerResponseDto,
  lastMessageAt = '2026-11-29T14:32:00-03:00',
): ConversationSummaryResponseDto {
  return {
    id: conversationId,
    channelConnectionId: 'connection-1',
    lastMessageAt,
    contact: {
      id: 'contact-1',
      address: '100000000000001@lid',
      details: { channel: 'whatsapp', profileName: 'Mariana Souza' },
    },
    lastMessage: {
      author: 'contact',
      content: 'Tem o tênis 38 na cor preta?',
      isAudio: false,
      status: 'received',
      sentAt: '2026-11-29T14:32:00-03:00',
    },
    owner,
  };
}

function aMessage(
  author: ConversationMessageResponseDto['author'],
  content: string,
  sentAt: string,
): ConversationMessageResponseDto {
  return {
    id: `${author}-${sentAt}`,
    direction: author === 'contact' ? 'inbound' : 'outbound',
    author,
    content,
    isAudio: false,
    attachment: null,
    inReplyTo: null,
    status: author === 'contact' ? 'received' : 'sent',
    sentAt,
  };
}

/** Mariana's conversation, unread, and Carlos's, already read. */
function theList(
  owner: ConversationOwnerResponseDto,
): ConversationListItemResponseDto[] {
  return [
    { ...aSummary(owner), unread: true },
    {
      ...aSummary(owner),
      id: otherConversationId,
      contact: {
        id: 'contact-2',
        address: '100000000000002@lid',
        details: { channel: 'whatsapp', profileName: 'Carlos Lima' },
      },
      unread: false,
    },
  ];
}

/** The API of an open conversation; `owner` and `lastMessageAt` are read on every request, so a test can change them. */
function stubInbox(state: {
  owner: ConversationOwnerResponseDto;
  lastMessageAt?: string;
  /** Messages sent after the stubbed thread, newest first. */
  newerMessages?: ConversationMessageResponseDto[];
}) {
  return stubFetch([
    {
      method: 'GET',
      path: '/auth/profile',
      status: 200,
      body: {
        id: 'user-1',
        businessId: 'business-1',
        name: 'Ana',
        email: 'ana@loja.com',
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
      path: '/agents',
      status: 200,
      body: [{ id: agentId, name: 'Agente de vendas' }],
    },
    {
      method: 'GET',
      path: '/conversations',
      status: 200,
      body: () => ({ items: theList(state.owner), nextCursor: null }),
    },
    {
      method: 'GET',
      path: '/conversations?owner=human',
      status: 200,
      body: { items: [], nextCursor: null },
    },
    {
      method: 'GET',
      path: `/conversations/${conversationId}`,
      status: 200,
      body: () => aSummary(state.owner, state.lastMessageAt),
    },
    {
      method: 'GET',
      path: `/conversations/${conversationId}/messages`,
      status: 200,
      body: () => ({
        items: [
          ...(state.newerMessages ?? []),
          aMessage(
            'human',
            'Consegue sim, Mariana!',
            '2026-11-29T14:29:00-03:00',
          ),
          {
            ...aMessage(
              'contact',
              'Olha ele aqui',
              '2026-11-29T14:22:00-03:00',
            ),
            attachment: {
              fileType: 'image',
              url: 'https://loja.example/c71.jpg',
            },
          },
          aMessage(
            'agent',
            'Tenho sim: 3 unidades.',
            '2026-11-29T14:21:30-03:00',
          ),
          aMessage(
            'contact',
            'Oi! Tem o tênis 38?',
            '2026-11-29T14:21:00-03:00',
          ),
        ],
        nextCursor: null,
      }),
    },
    {
      method: 'GET',
      path: `/conversations/${conversationId}/ownerships`,
      status: 200,
      body: [
        {
          owner: { type: 'agent', agentId },
          startedAt: '2026-11-29T14:00:00-03:00',
          endedAt: '2026-11-29T14:28:00-03:00',
        },
        {
          owner: { type: 'human' },
          startedAt: '2026-11-29T14:28:00-03:00',
          endedAt: null,
        },
      ],
    },
    {
      method: 'POST',
      path: `/conversations/${conversationId}/read`,
      status: 204,
    },
    {
      method: 'POST',
      path: `/conversations/${conversationId}/takeover`,
      status: 200,
      body: () => {
        state.owner = { type: 'human' };
        return { conversationId, owner: state.owner, takenOver: true };
      },
    },
    {
      method: 'POST',
      path: `/conversations/${conversationId}/release`,
      status: 200,
      body: () => {
        state.owner = { type: 'agent', agentId };
        return { conversationId, owner: state.owner, released: true };
      },
    },
    {
      method: 'POST',
      path: `/conversations/${conversationId}/messages`,
      status: 202,
      body: aMessage('human', 'Já separei o seu.', '2026-11-29T14:40:00-03:00'),
    },
  ]);
}

function requestsTo(fetchMock: ReturnType<typeof stubFetch>, method: string) {
  return fetchMock.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET') === method)
    .map(([url, init]) => ({ url: String(url), body: init?.body }));
}

/** What the human did in the conversation, leaving out the reads that opening it makes. */
function actionsSent(fetchMock: ReturnType<typeof stubFetch>) {
  return requestsTo(fetchMock, 'POST').filter(
    (request) => !request.url.endsWith('/read'),
  );
}

function readsSent(fetchMock: ReturnType<typeof stubFetch>) {
  return requestsTo(fetchMock, 'POST').filter((request) =>
    request.url.endsWith('/read'),
  );
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['Date'],
    now: new Date('2026-11-29T15:00:00-03:00'),
  });
});

describe('inbox', () => {
  it('lists the conversations with the contact and the last message', async () => {
    stubInbox({ owner: { type: 'human' } });

    renderAt('/conversations');

    const row = await screen.findByRole('link', { name: /Mariana Souza/ });
    expect(within(row).getByText('Tem o tênis 38 na cor preta?')).toBeTruthy();
    expect(within(row).getByText('14:32')).toBeTruthy();
  });

  it('highlights the unread conversations in the list', async () => {
    stubInbox({ owner: { type: 'human' } });

    renderAt('/conversations');

    const unread = await screen.findByRole('link', { name: /Mariana Souza/ });
    const read = screen.getByRole('link', { name: /Carlos Lima/ });
    expect(within(unread).getByText('Não lida')).toBeTruthy();
    expect(within(read).queryByText('Não lida')).toBeNull();
  });

  it('keeps the background of the open conversation off an unread one', async () => {
    stubInbox({ owner: { type: 'human' } });

    renderAt('/conversations');

    const unread = await screen.findByRole('link', { name: /Mariana Souza/ });
    expect(unread.className).not.toContain('bg-[#F3F6FB]');
  });

  it('marks the conversation as read when it opens', async () => {
    const fetchMock = stubInbox({ owner: { type: 'human' } });

    renderAt(`/conversations/${conversationId}`);

    await vi.waitFor(() =>
      expect(readsSent(fetchMock).map((request) => request.url)).toEqual([
        `/api/conversations/${conversationId}/read`,
      ]),
    );
  });

  it('marks the conversation as read again when a message arrives while it is open', async () => {
    vi.useFakeTimers({
      toFake: [
        'Date',
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
      ],
      now: new Date('2026-11-29T15:00:00-03:00'),
      shouldAdvanceTime: true,
    });
    const state: {
      owner: ConversationOwnerResponseDto;
      lastMessageAt?: string;
    } = { owner: { type: 'human' } };
    const fetchMock = stubInbox(state);
    renderAt(`/conversations/${conversationId}`);
    await vi.waitFor(() => expect(readsSent(fetchMock)).toHaveLength(1));

    state.lastMessageAt = '2026-11-29T15:01:00-03:00';
    await act(() => vi.advanceTimersByTimeAsync(5_000));

    await vi.waitFor(() => expect(readsSent(fetchMock)).toHaveLength(2));
  });

  it('asks only for the conversations with a human when "Com humano" is chosen', async () => {
    const fetchMock = stubInbox({ owner: { type: 'human' } });
    renderAt('/conversations');
    await screen.findByRole('link', { name: /Mariana Souza/ });

    fireEvent.click(screen.getByRole('radio', { name: 'Com humano' }));

    expect(
      await screen.findByText('Nenhuma conversa com humano agora.'),
    ).toBeTruthy();
    expect(
      requestsTo(fetchMock, 'GET').map((request) => request.url),
    ).toContain('/api/conversations?owner=human');
  });

  it('shows the thread with each author and when the human took over', async () => {
    stubInbox({ owner: { type: 'human' } });

    renderAt(`/conversations/${conversationId}`);

    expect(await screen.findByText('Oi! Tem o tênis 38?')).toBeTruthy();
    expect(await screen.findByText('Agente de vendas')).toBeTruthy();
    expect(screen.getByText('Você')).toBeTruthy();
    expect(screen.getByText('Você assumiu a conversa · 14:28')).toBeTruthy();
  });

  it('shows the image of a message with its caption', async () => {
    stubInbox({ owner: { type: 'human' } });

    renderAt(`/conversations/${conversationId}`);

    const image = await screen.findByRole('img', { name: 'Foto' });
    expect(image.getAttribute('src')).toBe('https://loja.example/c71.jpg');
    expect(image.parentElement?.textContent).toContain('Olha ele aqui');
  });

  it('shows the message the contact replied to above the reply', async () => {
    stubInbox({
      owner: { type: 'human' },
      newerMessages: [
        {
          ...aMessage(
            'contact',
            'Gostei desse aqui',
            '2026-11-29T14:30:00-03:00',
          ),
          inReplyTo: {
            id: 'agent-photo',
            author: 'agent',
            content: 'iPhone 12 Pro Max 128gb',
            isAudio: false,
            isImage: true,
            sentAt: '2026-11-29T14:21:30-03:00',
          },
        },
      ],
    });

    renderAt(`/conversations/${conversationId}`);

    const replied = await screen.findByLabelText('Mensagem respondida');
    expect(replied.textContent).toContain('Agente de vendas');
    expect(replied.textContent).toContain('Foto · iPhone 12 Pro Max 128gb');
    expect(replied.parentElement?.textContent).toContain('Gostei desse aqui');
  });

  it('takes the conversation over from the agent and opens the composer', async () => {
    const fetchMock = stubInbox({ owner: { type: 'agent', agentId } });
    renderAt(`/conversations/${conversationId}`);
    expect(
      await screen.findByText('O agente está respondendo esta conversa.'),
    ).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Mensagem' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Assumir conversa' }));

    expect(
      await screen.findByRole('textbox', { name: 'Mensagem' }),
    ).toBeTruthy();
    expect(actionsSent(fetchMock).map((request) => request.url)).toEqual([
      `/api/conversations/${conversationId}/takeover`,
    ]);
  });

  it('sends what the human writes when Enter is pressed', async () => {
    const fetchMock = stubInbox({ owner: { type: 'human' } });
    renderAt(`/conversations/${conversationId}`);
    const input = await screen.findByRole('textbox', { name: 'Mensagem' });

    fireEvent.change(input, { target: { value: 'Já separei o seu.' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await vi.waitFor(() =>
      expect(actionsSent(fetchMock)).toEqual([
        {
          url: `/api/conversations/${conversationId}/messages`,
          body: JSON.stringify({ text: 'Já separei o seu.' }),
        },
      ]),
    );
  });

  it('hands the conversation back to the agent', async () => {
    const fetchMock = stubInbox({ owner: { type: 'human' } });
    renderAt(`/conversations/${conversationId}`);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Devolver ao agente' }),
    );

    expect(
      await screen.findByText('O agente está respondendo esta conversa.'),
    ).toBeTruthy();
    expect(actionsSent(fetchMock).map((request) => request.url)).toEqual([
      `/api/conversations/${conversationId}/release`,
    ]);
  });
});
