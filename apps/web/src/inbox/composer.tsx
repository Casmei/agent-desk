import {
  PaperclipIcon,
  SendHorizontalIcon,
  SparklesIcon,
  UserRoundIcon,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  useConversationMessagesSend,
  useConversationOwnerTakeOver,
} from '@/api/generated/conversations/conversations';
import type { ConversationOwnerResponseDtoType } from '@/api/generated/model';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useRefreshConversation } from './inbox-queries';

/**
 * The human writes only while owning the conversation: a message sent from the
 * panel goes out through the system, so it would not silence the agent.
 */
export function Composer({
  conversationId,
  ownedBy,
}: {
  conversationId: string;
  ownedBy: ConversationOwnerResponseDtoType;
}) {
  return (
    <footer className="flex shrink-0 flex-col gap-2.5 bg-background px-3 pt-3 pb-4 md:px-12 md:pb-6">
      {ownedBy === 'agent' ? (
        <TakeOver conversationId={conversationId} />
      ) : (
        <>
          <p className="rounded-[10px] bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Você está no comando. O agente está em silêncio nesta conversa.
          </p>
          <MessageInput conversationId={conversationId} />
        </>
      )}
    </footer>
  );
}

function TakeOver({ conversationId }: { conversationId: string }) {
  const refresh = useRefreshConversation(conversationId);
  const takeOver = useConversationOwnerTakeOver({
    mutation: {
      onSuccess: refresh,
      onError: () => toast.error('Não foi possível assumir a conversa.'),
    },
  });

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl bg-[#FAFAFA] px-4 py-5 outline-1 -outline-offset-1 outline-[#EEF0F3]">
      <p className="flex items-center gap-1.5 text-[13px] text-[#52525B]">
        <SparklesIcon className="size-3.5 text-agent" />O agente está
        respondendo esta conversa.
      </p>
      <Button
        className="rounded-full px-5"
        disabled={takeOver.isPending}
        onClick={() => takeOver.mutate({ conversationId })}
      >
        <UserRoundIcon />
        Assumir conversa
      </Button>
    </div>
  );
}

function MessageInput({ conversationId }: { conversationId: string }) {
  const [text, setText] = useState('');
  const refresh = useRefreshConversation(conversationId);
  const send = useConversationMessagesSend({
    mutation: {
      onSuccess: () => {
        setText('');
        return refresh();
      },
      onError: () => toast.error('Não foi possível enviar a mensagem.'),
    },
  });

  function submit() {
    const typed = text.trim();
    if (!typed || send.isPending) return;
    send.mutate({ conversationId, data: { text: typed } });
  }

  return (
    <form
      className="flex items-end gap-2.5 rounded-xl bg-[#F7F7F8] py-2 pr-2 pl-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          {/* A disabled button gets no pointer events; the span keeps the tooltip. */}
          <span className="mb-1.5">
            <PaperclipIcon
              className="size-4 text-muted-foreground/60"
              aria-label="Anexar (em breve)"
            />
          </span>
        </TooltipTrigger>
        <TooltipContent>Em breve</TooltipContent>
      </Tooltip>
      <textarea
        aria-label="Mensagem"
        placeholder="Escreva uma mensagem…"
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            submit();
          }
        }}
        className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground/70"
      />
      <Button
        type="submit"
        size="icon"
        className="size-[30px] shrink-0 rounded-full"
        disabled={!text.trim() || send.isPending}
        aria-label="Enviar"
      >
        <SendHorizontalIcon className="size-4" />
      </Button>
    </form>
  );
}
