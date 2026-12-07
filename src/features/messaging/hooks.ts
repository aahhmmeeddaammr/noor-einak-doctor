import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import { messagingApi } from './api';

export function useStartConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (otherUserId: string) => messagingApi.getOrCreateConversation(otherUserId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

export function useConversations(search?: string) {
  return useQuery({
    queryKey: ['conversations', search],
    queryFn: () => messagingApi.getConversations({ search }),
    refetchInterval: 30000,
  });
}

export function useMessages(conversationId: string, params?: any) {
  return useQuery({
    queryKey: ['messages', conversationId, params],
    queryFn: () => messagingApi.getMessages(conversationId, params),
    enabled: !!conversationId,
    refetchInterval: 30000,
  });
}

export function useSendMessage(conversationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) =>
      messagingApi.sendMessage(conversationId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

const MEDIA_TYPES = ['image', 'video', 'audio', 'file'];

/** Every attachment in a conversation, newest first, loaded page by page. */
export function useConversationMedia(conversationId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['conversation-media', conversationId],
    queryFn: ({ pageParam }) =>
      messagingApi.getMessages(conversationId, { page: pageParam, limit: 40, media: true }) as Promise<any>,
    initialPageParam: 1,
    getNextPageParam: (last: any) =>
      last?.meta && last.meta.page < last.meta.pages ? last.meta.page + 1 : undefined,
    select: (data) => ({
      // The server filters with media=true; filtering again keeps this correct on older servers.
      items: data.pages
        .flatMap((p: any) => p?.data ?? [])
        .filter((m: any) => MEDIA_TYPES.includes(m.type) && m.fileUrl),
    }),
    enabled: enabled && !!conversationId,
  });
}
