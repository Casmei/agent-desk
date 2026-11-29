import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import {
  conversationMessagesList,
  conversationsList,
  getConversationMessagesListQueryKey,
  getConversationsGetQueryKey,
  getConversationsListQueryKey,
  getConversationsOwnershipsQueryKey,
} from '@/api/generated/conversations/conversations';
import type { ConversationsListOwner } from '@/api/generated/model';

// Polling keeps the inbox fresh until the API pushes changes (SSE).
export const THREAD_REFRESH_MS = 5_000;
export const LIST_REFRESH_MS = 15_000;

export function useConversationList(filters: {
  q?: string;
  owner?: ConversationsListOwner;
}) {
  return useInfiniteQuery({
    queryKey: [...getConversationsListQueryKey(), filters],
    queryFn: ({ pageParam }) =>
      conversationsList({
        ...filters,
        ...(pageParam && { cursor: pageParam }),
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchInterval: LIST_REFRESH_MS,
  });
}

/** Pages of the thread, newest first: the next page has older messages. */
export function useThreadMessages(conversationId: string) {
  return useInfiniteQuery({
    queryKey: getConversationMessagesListQueryKey(conversationId),
    queryFn: ({ pageParam }) =>
      conversationMessagesList(
        conversationId,
        pageParam ? { cursor: pageParam } : {},
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchInterval: THREAD_REFRESH_MS,
  });
}

/** Everything the inbox shows about one conversation, refetched after the human acts on it. */
export function useRefreshConversation(conversationId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [
        getConversationsGetQueryKey(conversationId),
        getConversationsOwnershipsQueryKey(conversationId),
        getConversationMessagesListQueryKey(conversationId),
        getConversationsListQueryKey(),
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
}
