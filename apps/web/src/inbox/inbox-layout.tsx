import { Outlet, useParams } from '@tanstack/react-router';
import { cn } from '@/lib/utils';
import { ConversationList } from './conversation-list';

export function InboxLayout() {
  const { conversationId } = useParams({ strict: false });
  const open = conversationId !== undefined;

  return (
    <main className="flex min-h-0 flex-1 px-0 pb-0 md:pr-3 md:pb-3">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background outline-1 -outline-offset-1 outline-border md:rounded-[14px]">
        <h1 className="hidden h-16 shrink-0 items-center px-8 text-[22px] font-bold tracking-[-0.4px] md:flex">
          Caixa de entrada
        </h1>
        <div className="flex min-h-0 flex-1 border-[#EEEEF0] md:border-t">
          {/* On a phone the list and the open conversation take turns on the screen. */}
          <ConversationList
            className={cn(
              'w-full border-[#EEEEF0] md:flex md:w-[340px] md:shrink-0 md:border-r',
              open && 'hidden',
            )}
          />
          <div
            className={cn('min-w-0 flex-1 md:flex', open ? 'flex' : 'hidden')}
          >
            <Outlet />
          </div>
        </div>
      </div>
    </main>
  );
}
