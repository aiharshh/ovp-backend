import { useState } from 'react';
import { PenLine } from 'lucide-react';
import PostCard from '../components/PostCard';
import { Empty, ErrorState, LoadMore, Skeleton, cx } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useGate } from '../lib/gate';
import { useExploreFeed, useFollowingFeed } from '../lib/queries';
import { useUI } from '../lib/uictx';
import { flatPages } from '../lib/format';
import { useTitle } from '../lib/hooks';

export default function Posts() {
  useTitle('Posts');
  const { user } = useAuth();
  const gate = useGate();
  const ui = useUI();
  const [tab, setTab] = useState('all');

  const explore = useExploreFeed();
  const following = useFollowingFeed();
  const active = tab === 'following' && user ? following : explore;
  const posts = flatPages(active.data).filter((i) => i.type === 'tweet');

  return (
    <div className="page max-w-2xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-title text-3xl md:text-4xl">Posts</h1>
          <p className="mt-1 text-sm text-mute">Quick updates and thoughts from creators.</p>
        </div>
        {user && (
          <div className="flex gap-2">
            <button type="button" onClick={() => setTab('all')} className={cx('chip', tab === 'all' && 'chip-on')}>All</button>
            <button type="button" onClick={() => setTab('following')} className={cx('chip', tab === 'following' && 'chip-on')}>Following</button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => { if (gate('write a post')) ui.openComposer(); }}
        className="panel mb-5 flex w-full items-center gap-3 p-3.5 text-left text-mute transition-colors hover:bg-raised"
      >
        <PenLine size={18} />
        <span>What is happening?</span>
      </button>

      {active.isLoading ? (
        <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}</div>
      ) : active.isError ? (
        <ErrorState error={active.error} onRetry={active.refetch} />
      ) : posts.length === 0 ? (
        <Empty
          icon={PenLine}
          title={tab === 'following' ? 'No posts from people you follow' : 'No posts yet'}
          text="Be the first to share a thought with the community."
        />
      ) : (
        <>
          <div className="space-y-3">
            {posts.map((t) => <PostCard key={t._id} tweet={t} />)}
          </div>
          <LoadMore hasMore={active.hasNextPage} loading={active.isFetchingNextPage} onMore={() => active.fetchNextPage()} />
        </>
      )}
    </div>
  );
}
