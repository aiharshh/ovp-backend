import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import VideoCard from '../components/VideoCard';
import { GRID } from '../components/FeedBlocks';
import { Empty, ErrorState, LoadMore, VideoSkeleton, cx } from '../components/ui';
import { useVideoList } from '../lib/queries';
import { flatPages } from '../lib/format';
import { useTitle } from '../lib/hooks';

const SORTS = [
  { key: 'latest', label: 'Latest', sortBy: 'createdAt', sortType: 'desc' },
  { key: 'popular', label: 'Most viewed', sortBy: 'views', sortType: 'desc' },
  { key: 'short', label: 'Shortest', sortBy: 'duration', sortType: 'asc' },
  { key: 'long', label: 'Longest', sortBy: 'duration', sortType: 'desc' },
];

export default function Explore() {
  const [sp, setSp] = useSearchParams();
  const query = sp.get('q') || '';
  const sort = SORTS.find((s) => s.key === (sp.get('sort') || (query ? 'latest' : 'popular'))) || SORTS[1];
  useTitle(query ? `Search: ${query}` : 'Explore');
  const q = useVideoList({ query, sortBy: sort.sortBy, sortType: sort.sortType, limit: 12 });
  const videos = flatPages(q.data);
  const total = q.data?.pages?.[0]?.totalDocs;

  const setSort = (k) => { const n = new URLSearchParams(sp); n.set('sort', k); setSp(n, { replace: true }); };

  return (
    <div className="page">
      <div className="mb-5">
        <h1 className="font-title text-3xl md:text-4xl">{query ? <>Results for "{query}"</> : 'Explore'}</h1>
        <p className="mt-1 text-sm text-mute">{query ? (total != null ? `${total} ${total === 1 ? 'video' : 'videos'} found` : 'Searching') : 'What people are watching right now.'}</p>
      </div>
      <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {SORTS.map((s) => <button key={s.key} onClick={() => setSort(s.key)} className={cx('chip', sort.key === s.key && 'chip-on')}>{s.label}</button>)}
      </div>

      {q.isLoading ? <div className={GRID}>{Array.from({ length: 8 }, (_, i) => <VideoSkeleton key={i} />)}</div>
        : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} />
          : videos.length === 0 ? (
            <Empty icon={Search} title={query ? `Nothing matches "${query}"` : 'No videos yet'} text={query ? 'Check the spelling or try a shorter word.' : undefined}
              action={query ? <Link to="/explore" className="btn btn-quiet">See everything</Link> : null} />
          ) : (
            <>
              <div className={GRID}>{videos.map((v) => <VideoCard key={v._id} video={v} />)}</div>
              <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => q.fetchNextPage()} />
            </>
          )}
    </div>
  );
}
