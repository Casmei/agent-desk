import { Link } from '@tanstack/react-router';
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  BotIcon,
  CheckIcon,
  ClockIcon,
  ImageIcon,
  SparklesIcon,
  UserRoundIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAgentsList } from '@/api/generated/agents/agents';
import {
  useConversationOwnerRelease,
  useConversationsGet,
  useConversationsOwnerships,
} from '@/api/generated/conversations/conversations';
import type {
  ConversationMessageResponseDto,
  ConversationSummaryResponseDto,
  RepliedMessageResponseDto,
} from '@/api/generated/model';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Composer } from './composer';
import { Avatar } from './conversation-list';
import {
  THREAD_REFRESH_MS,
  useMarkReadWhileOpen,
  useRefreshConversation,
  useThreadMessages,
} from './inbox-queries';
import { clockTime, contactName } from './labels';
import { buildTimeline, type TimelineItem } from './timeline';
import { useNow } from './use-now';

export function ConversationPanel({
  conversationId,
}: {
  conversationId: string;
}) {
  const conversation = useConversationsGet(conversationId, {
    query: { refetchInterval: THREAD_REFRESH_MS },
  });
  useMarkReadWhileOpen(conversationId, conversation.data?.lastMessageAt);

  if (conversation.isError) {
    return (
      <p className="m-auto text-sm text-muted-foreground">
        Não foi possível abrir esta conversa.
      </p>
    );
  }
  if (!conversation.data) return null;

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-[#FCFCFD]">
      <ConversationHeader conversation={conversation.data} />
      <Thread
        conversationId={conversationId}
        contactName={contactName(conversation.data.contact)}
      />
      <Composer
        conversationId={conversationId}
        ownedBy={conversation.data.owner.type}
      />
    </section>
  );
}

function ConversationHeader({
  conversation,
}: {
  conversation: ConversationSummaryResponseDto;
}) {
  const name = contactName(conversation.contact);
  const refresh = useRefreshConversation(conversation.id);
  const release = useConversationOwnerRelease({
    mutation: {
      onSuccess: refresh,
      onError: () => toast.error('Não foi possível devolver ao agente.'),
    },
  });

  return (
    <header className="flex h-16 shrink-0 items-center gap-2.5 border-b border-[#EEEEF0] bg-background px-3 md:px-7">
      <Button variant="ghost" size="icon" className="md:hidden" asChild>
        <Link
          to="/conversations"
          search={(previous) => previous}
          aria-label="Voltar"
        >
          <ArrowLeftIcon />
        </Link>
      </Button>
      <Avatar name={name} className="size-8 text-[11px]" />
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <h2 className="truncate text-[13px] font-semibold">{name}</h2>
        <span className="text-[11px] text-muted-foreground">WhatsApp</span>
      </div>
      {conversation.owner.type === 'human' ? (
        <Button
          variant="outline"
          size="sm"
          className="rounded-full"
          disabled={release.isPending}
          onClick={() => release.mutate({ conversationId: conversation.id })}
        >
          <BotIcon />
          Devolver ao agente
        </Button>
      ) : (
        <span className="flex items-center gap-1.5 rounded-full bg-agent-muted px-3 py-1.5 text-xs font-semibold text-agent">
          <SparklesIcon className="size-3.5" />
          Agente no comando
        </span>
      )}
    </header>
  );
}

function Thread({
  conversationId,
  contactName,
}: {
  conversationId: string;
  contactName: string;
}) {
  const messages = useThreadMessages(conversationId);
  const ownerships = useConversationsOwnerships(conversationId, {
    query: { refetchInterval: THREAD_REFRESH_MS },
  });
  const agents = useAgentsList();
  const now = useNow();

  const items = buildTimeline({
    messages: (messages.data?.pages.flatMap((page) => page.items) ?? [])
      .slice()
      .reverse(),
    ownerships: ownerships.data ?? [],
    agentNames: new Map(agents.data?.map((agent) => [agent.id, agent.name])),
    now,
  });

  return (
    // column-reverse keeps the newest message in view, like a chat.
    <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-4 py-7 md:px-12">
      <ol className="flex flex-col gap-[18px]">
        {messages.hasNextPage && (
          <li className="self-center">
            <Button
              variant="ghost"
              size="sm"
              disabled={messages.isFetchingNextPage}
              onClick={() => messages.fetchNextPage()}
            >
              Carregar anteriores
            </Button>
          </li>
        )}
        {items.map((item) => (
          <li key={item.key}>
            <TimelineEntry item={item} contactName={contactName} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function TimelineEntry({
  item,
  contactName,
}: {
  item: TimelineItem;
  contactName: string;
}) {
  if (item.kind === 'day') {
    return (
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-[#E6E8EC]" />
        <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold outline-1 -outline-offset-1 outline-[#E6E8EC]">
          {item.label}
        </span>
        <span className="h-px flex-1 bg-[#E6E8EC]" />
      </div>
    );
  }
  if (item.kind === 'ownership') {
    return (
      <p
        className={cn(
          'mx-auto w-fit rounded-full px-3 py-1 text-[11px]',
          item.owner === 'human'
            ? 'bg-amber-50 text-amber-700'
            : 'bg-agent-muted font-medium text-agent',
        )}
      >
        {item.label}
      </p>
    );
  }
  return (
    <MessageBubble
      message={item.message}
      agentName={item.agentName}
      repliedAuthorName={
        item.message.inReplyTo?.author === 'contact'
          ? contactName
          : item.inReplyToAgentName
      }
    />
  );
}

function MessageBubble({
  message,
  agentName,
  repliedAuthorName,
}: {
  message: ConversationMessageResponseDto;
  agentName: string | null;
  /** Who wrote the replied message, when it was the contact or an agent. */
  repliedAuthorName: string | null;
}) {
  const fromContact = message.author === 'contact';
  const image =
    message.attachment?.fileType === 'image' ? message.attachment : null;
  const replied = message.inReplyTo;
  return (
    <div
      className={cn(
        'flex flex-col gap-1',
        fromContact ? 'items-start' : 'items-end',
      )}
    >
      <div
        className={cn(
          'max-w-[min(85%,34rem)] text-sm/5 whitespace-pre-wrap break-words',
          image ? 'w-[260px] p-1' : replied ? 'w-[368px] p-1' : 'px-3.5 py-2.5',
          fromContact &&
            'rounded-[14px_14px_14px_4px] bg-background text-[#27272A] outline-1 -outline-offset-1 outline-[#E6E8EC]',
          message.author === 'agent' &&
            'rounded-[14px_14px_4px_14px] bg-[#F1F4FA] text-[#1F2937]',
          message.author === 'human' &&
            'rounded-[14px_14px_4px_14px] bg-accent text-[#1F2937]',
          message.isAudio && 'italic text-muted-foreground',
        )}
      >
        {replied && (
          <RepliedMessageQuote
            replied={replied}
            authorName={repliedAuthorName}
          />
        )}
        {image ? (
          <>
            <img
              src={image.url}
              alt="Foto"
              className="h-[260px] w-full rounded-[10px] object-cover"
            />
            {message.content && (
              <p className="px-2.5 py-1.5">{message.content}</p>
            )}
          </>
        ) : (
          <p className={cn(replied && 'px-2.5 py-1.5')}>
            {message.isAudio ? 'Áudio' : message.content}
          </p>
        )}
      </div>
      <span className="flex items-center gap-[5px] text-[11px]">
        {message.author === 'agent' && (
          <>
            <SparklesIcon className="size-3 text-agent" />
            <span className="font-semibold text-agent">{agentName}</span>
          </>
        )}
        {message.author === 'human' && (
          <>
            <UserRoundIcon className="size-3 text-primary" />
            <span className="font-semibold text-primary">Você</span>
          </>
        )}
        <time dateTime={message.sentAt} className="text-muted-foreground/80">
          {clockTime(new Date(message.sentAt))}
        </time>
        {!fromContact && <DeliveryStatus status={message.status} />}
      </span>
    </div>
  );
}

function RepliedMessageQuote({
  replied,
  authorName,
}: {
  replied: RepliedMessageResponseDto;
  authorName: string | null;
}) {
  const snippet = replied.isAudio
    ? 'Áudio'
    : replied.isImage
      ? ['Foto', replied.content].filter(Boolean).join(' · ')
      : replied.content;
  return (
    <blockquote
      aria-label="Mensagem respondida"
      className="flex overflow-hidden rounded-[10px] bg-[#F4F5F8] not-italic"
    >
      <span
        className={cn(
          'w-[3px] shrink-0',
          replied.author === 'agent' && 'bg-agent',
          replied.author === 'human' && 'bg-primary',
          replied.author === 'contact' && 'bg-[#A1A1AA]',
        )}
      />
      <div className="flex min-w-0 flex-col gap-0.5 px-3 py-2">
        <span
          className={cn(
            'flex items-center gap-1 text-xs font-semibold',
            replied.author === 'agent' && 'text-agent',
            replied.author === 'human' && 'text-primary',
            replied.author === 'contact' && 'text-[#52525B]',
          )}
        >
          {replied.author === 'agent' && (
            <SparklesIcon className="size-[11px]" />
          )}
          {replied.author === 'human' && (
            <UserRoundIcon className="size-[11px]" />
          )}
          {replied.author === 'human' ? 'Você' : authorName}
        </span>
        <span className="flex min-w-0 items-center gap-1 text-[13px] text-[#71717A]">
          {replied.isImage && <ImageIcon className="size-3 shrink-0" />}
          <span className="truncate">{snippet}</span>
        </span>
      </div>
    </blockquote>
  );
}

function DeliveryStatus({
  status,
}: {
  status: ConversationMessageResponseDto['status'];
}) {
  if (status === 'pending') {
    return (
      <ClockIcon
        className="size-3 text-muted-foreground"
        aria-label="Enviando"
      />
    );
  }
  if (status === 'failed') {
    return (
      <AlertCircleIcon
        className="size-3 text-destructive"
        aria-label="Não enviada"
      />
    );
  }
  return <CheckIcon className="size-3 text-primary" aria-label="Enviada" />;
}
