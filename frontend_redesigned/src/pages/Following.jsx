import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import FeedBlocks, { GRID } from '../components/FeedBlocks';
import { Avatar, Empty, ErrorState, LoadMore, VideoSkeleton } from '../components/ui';
import { useFollowingFeed, useSubscriptions } from '../lib/queries';
import { flatPages } from '../lib/format';
import { useTitle } from '../lib/hooks';

export default function Following() {
  useTitle('Following');
  const subs = useSubscriptions();
  const q = useFollowingFeed();
  const items = flatPages(q.data);
  const channels = subs.data || [];

  return (
    <div className="page">
      <h1 className="mb-4 font-title text-3xl md:text-4xl">Following</h1>

      {channels.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-8 flex gap-4 overflow-x-auto px-4 md:mx-0 md:px-0" aria-label="Channels you follow">
          {channels.map((c) => (
            <Link key={c._id} to={`/c/${c.username}`} className="flex w-[72px] shrink-0 flex-col items-center gap-1.5 text-center">
              <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FFD23F] via-[#F0368C] to-[#4C6FFF] p-[2.5px]"><span className="inline-flex items-center justify-center rounded-full bg-bg p-[2px]"><Avatar src={c.avatar} name={c.fullName} size={58} /></span></span>
              <span className="w-full truncate text-xs font-semibold">{c.fullName}</span>
            </Link>
          ))}
        </div>
      )}

      {q.isLoading ? <div className={GRID}>{Array.from({ length: 4 }, (_, i) => <VideoSkeleton key={i} />)}</div>
        : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} />
          : items.length === 0 ? (
            <Empty icon={Users} title={channels.length ? 'Nothing new yet' : 'You are not following anyone'}
              text={channels.length ? 'New videos and posts from your channels will show up here.' : 'Follow a few creators and their videos and posts will appear here.'}
              action={<Link to="/explore" className="btn btn-primary">Find creators</Link>} />
          ) : (
            <>
              <FeedBlocks items={items} postsTitle="Posts from people you follow" />
              <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => q.fetchNextPage()} />
            </>
          )}
    </div>
  );
}
