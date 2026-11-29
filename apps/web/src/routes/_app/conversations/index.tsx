import { createFileRoute } from '@tanstack/react-router';
import { MessagesSquareIcon } from 'lucide-react';

export const Route = createFileRoute('/_app/conversations/')({
  component: () => (
    <div className="m-auto flex flex-col items-center gap-2 text-muted-foreground">
      <MessagesSquareIcon className="size-6" />
      <p className="text-sm">Selecione uma conversa</p>
    </div>
  ),
});
