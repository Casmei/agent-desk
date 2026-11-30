import {
  Link,
  useNavigate,
  useParams,
  useSearch,
} from '@tanstack/react-router';
import { SearchIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ConversationListItemResponseDto } from '@/api/generated/model';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { useConversationList } from './inbox-queries';
import { contactName, initials, listTime } from './labels';
import { useNow } from './use-now';

const SEARCH_DELAY_MS = 300;

export function ConversationList({ className }: { className?: string }) {
  const search = useSearch({ from: '/_app/conversations' });
  const list = useConversationList(search);
  const conversations = list.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <aside
      className={cn('flex min-h-0 flex-col gap-2 px-3 py-4', className)}
      aria-label="Conversas"
    >
      <SearchBox />
      <OwnerFilter />
      <nav className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
        {conversations.map((conversation) => (
          <ConversationRow key={conversation.id} conversation={conversation} />
        ))}
        {list.isSuccess && conversations.length === 0 && (
          <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">
            {search.owner === 'human'
              ? 'Nenhuma conversa com humano agora.'
              : search.q
                ? 'Nenhuma conversa encontrada.'
                : 'Nenhuma conversa ainda.'}
          </p>
        )}
        {list.hasNextPage && (
          <Button
            variant="ghost"
            size="sm"
            className="my-2 self-center"
            disabled={list.isFetchingNextPage}
            onClick={() => list.fetchNextPage()}
          >
            Carregar mais
          </Button>
        )}
      </nav>
    </aside>
  );
}

function SearchBox() {
  const { q } = useSearch({ from: '/_app/conversations' });
  const navigate = useNavigate({ from: '/conversations' });
  const [text, setText] = useState(q ?? '');

  useEffect(() => {
    const typed = text.trim() || undefined;
    if (typed === q) return;
    const timer = setTimeout(
      () =>
        navigate({
          search: ({ q: _previous, ...rest }) =>
            typed ? { ...rest, q: typed } : rest,
          replace: true,
        }),
      SEARCH_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [text, q, navigate]);

  return (
    <label className="flex items-center gap-2 rounded-full bg-background px-3 py-2 outline-1 -outline-offset-1 outline-[#E4E7EC] focus-within:outline-2 focus-within:outline-ring">
      <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
      <input
        type="search"
        aria-label="Buscar contato ou mensagem"
        placeholder="Buscar contato ou mensagem"
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground/70"
      />
    </label>
  );
}

function OwnerFilter() {
  const { owner } = useSearch({ from: '/_app/conversations' });
  const navigate = useNavigate({ from: '/conversations' });

  return (
    <ToggleGroup
      type="single"
      value={owner ?? 'all'}
      onValueChange={(value) =>
        value &&
        navigate({
          search: ({ owner: _previous, ...rest }) =>
            value === 'human' ? { ...rest, owner: 'human' } : rest,
        })
      }
      className="w-full rounded-lg bg-[#F1F3F5] p-[3px]"
    >
      {[
        { value: 'all', label: 'Todas' },
        { value: 'human', label: 'Com humano' },
      ].map(({ value, label }) => (
        <ToggleGroupItem
          key={value}
          value={value}
          className="flex-1 rounded-md py-1.5 text-[13px] font-medium text-[#6B7280] data-[state=on]:bg-background data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:shadow-xs"
        >
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

function ConversationRow({
  conversation,
}: {
  conversation: ConversationListItemResponseDto;
}) {
  const { conversationId } = useParams({ strict: false });
  const now = useNow();
  const name = contactName(conversation.contact);
  const { lastMessage } = conversation;
  const preview = lastMessage.isAudio ? 'Áudio' : lastMessage.content;

  return (
    <Link
      to="/conversations/$conversationId"
      params={{ conversationId: conversation.id }}
      search={(previous) => previous}
      className={cn(
        'flex gap-3 rounded-lg p-3 hover:bg-muted/60',
        (conversation.unread || conversationId === conversation.id) &&
          'bg-[#F3F6FB] hover:bg-[#F3F6FB]',
      )}
    >
      <Avatar name={name} className="size-10 text-xs" />
      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-[13px] font-semibold text-foreground">
            {name}
          </span>
          <span
            className={cn(
              'shrink-0 text-[11px]',
              conversation.unread
                ? 'font-semibold text-[#2563EB]'
                : 'text-muted-foreground/80',
            )}
          >
            {listTime(new Date(conversation.lastMessageAt), now)}
          </span>
        </span>
        <span className="flex items-center gap-2">
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-[13px]',
              conversation.unread ? 'text-[#3F3F46]' : 'text-muted-foreground',
            )}
          >
            {preview}
          </span>
          {conversation.unread && (
            <span className="size-2 shrink-0 rounded-full bg-[#2F5BEA]">
              <span className="sr-only">Não lida</span>
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

export function Avatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-[#EEF0F3] font-semibold text-[#3F3F46]',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
