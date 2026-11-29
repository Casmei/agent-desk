import { createFileRoute } from '@tanstack/react-router';
import { ConversationPanel } from '@/inbox/conversation-panel';

export const Route = createFileRoute('/_app/conversations/$conversationId')({
  component: function ConversationRoute() {
    const { conversationId } = Route.useParams();
    // The key resets the composer and the scroll when another conversation opens.
    return (
      <ConversationPanel key={conversationId} conversationId={conversationId} />
    );
  },
});
