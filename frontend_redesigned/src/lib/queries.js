import { QueryClient, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { get } from './api';
import { useAuth } from './auth';
import { asVideo, docsOf, isVideoLike } from './format';

// Network blips and Render cold-starts are retried; real 4xx answers are not.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false, // the API is rate limited (300 / 15 min), so be gentle
      retry: (n, err) => n < 2 && (!err.response || err.response.status >= 500),
      retryDelay: (n) => 1500 * 2 ** n,
    },
  },
});

export const useUid = () => useAuth().user?._id || 'guest';

// ---------- infinite lists ----------
const nextPage = (last) => (last?.hasNextPage ? (last.page || 1) + 1 : undefined);

export function useExploreFeed() {
  const uid = useUid();
  return useInfiniteQuery({
    queryKey: ['feed', 'explore', uid],
    queryFn: ({ pageParam }) => get('/feed/explore', { page: pageParam, limit: 12 }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
}

export function useFollowingFeed() {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: ['feed', 'following', user?._id],
    queryFn: ({ pageParam }) => get('/feed', { page: pageParam, limit: 12 }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled: !!user,
  });
}

export function useVideoList({ query = '', sortBy = 'createdAt', sortType = 'desc', userId, isShort, limit = 12, enabled = true } = {}) {
  const uid = useUid();
  return useInfiniteQuery({
    queryKey: ['videos', { query, sortBy, sortType, userId, isShort, limit }, uid],
    queryFn: ({ pageParam }) => get('/videos', { page: pageParam, limit, query: query || undefined, sortBy, sortType, userId, isShort }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled,
  });
}

export function useComments(videoId) {
  const uid = useUid();
  return useInfiniteQuery({
    queryKey: ['comments', videoId, uid],
    queryFn: ({ pageParam }) => get(`/comments/${videoId}`, { page: pageParam, limit: 10 }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled: !!videoId,
  });
}

// ---------- single resources ----------
export function useVideo(id) {
  const uid = useUid();
  return useQuery({ queryKey: ['video', id, uid], queryFn: () => get(`/videos/${id}`), staleTime: 5 * 60_000, enabled: !!id });
}

export function useChannel(username) {
  const uid = useUid();
  return useQuery({ queryKey: ['channel', username, uid], queryFn: () => get(`/users/c/${username}`), enabled: !!username });
}

export function useTweets(userId) {
  return useQuery({ queryKey: ['tweets', userId], queryFn: () => get(`/tweets/user/${userId}`), enabled: !!userId });
}

export function usePlaylists(userId) {
  return useQuery({ queryKey: ['playlists', userId], queryFn: () => get(`/playlists/user/${userId}`), enabled: !!userId });
}

export function usePlaylist(id) {
  return useQuery({ queryKey: ['playlist', id], queryFn: () => get(`/playlists/${id}`), enabled: !!id });
}

export function useSubscriptions() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['subs', user?._id],
    queryFn: async () => (await get(`/subscriptions/u/${user._id}`)).map((s) => s.subscribedChannel).filter(Boolean),
    enabled: !!user,
  });
}

export function useHistory() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['history', user?._id],
    queryFn: async () => docsOf(await get('/users/history')).filter(isVideoLike),
    enabled: !!user,
  });
}

export function useLiked() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['liked', user?._id],
    queryFn: async () => docsOf(await get('/likes/videos')).map(asVideo).filter(isVideoLike),
    enabled: !!user,
  });
}

export function useStats() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['stats', user?._id], queryFn: () => get('/dashboard/stats'), enabled: !!user });
}

export function useStudioVideos() {
  const { user } = useAuth();
  return useQuery({ queryKey: ['studio', user?._id], queryFn: () => get('/dashboard/videos'), enabled: !!user });
}

// ---------- cache helpers ----------
// Update every page of an infinite list in place (used for optimistic edits/deletes).
export function patchPages(qc, key, fn) {
  qc.setQueriesData({ queryKey: key }, (old) => {
    if (!old?.pages) return old;
    return { ...old, pages: old.pages.map((p) => ({ ...p, docs: fn(docsOf(p)) })) };
  });
}

export function useInvalidate() {
  const qc = useQueryClient();
  return (...keys) => keys.forEach((k) => qc.invalidateQueries({ queryKey: k }));
}
