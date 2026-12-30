import { Link, useParams } from 'react-router-dom';
import { Calendar, ListVideo, PenLine, Settings, Upload, Video } from 'lucide-react';
import PostCard from '../components/PostCard';
import SubscribeButton from '../components/SubscribeButton';
import VideoCard from '../components/VideoCard';
import { GRID } from '../components/FeedBlocks';
import { Avatar, Empty, ErrorState, LoadMore, Skeleton, Tabs, VideoSkeleton, cx } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useChannel, usePlaylists, useTweets, useVideoList } from '../lib/queries';
import { useUI } from '../lib/uictx';
import { useTitle } from '../lib/hooks';
import { fmtDate, fmtNum, flatPages } from '../lib/format';
import { useState } from 'react';

function VideosTab({ c, mine, isShort = false }) {
  const [sort, setSort] = useState('createdAt');
  const q = useVideoList({ userId: c._id, isShort, sortBy: sort, limit: 12 });
  const videos = flatPages(q.data);
  return (
    <>
      <div className="mb-5 flex gap-2">
        {[['createdAt', 'Latest'], ['views', 'Popular']].map(([k, l]) => <button key={k} onClick={() => setSort(k)} className={cx('chip', sort === k && 'chip-on')}>{l}</button>)}
      </div>
      {q.isLoading ? <div className={GRID}>{Array.from({ length: 4 }, (_, i) => <VideoSkeleton key={i} />)}</div>
        : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} />
          : videos.length === 0 ? <Empty icon={Video} title={isShort ? 'No shorts yet' : 'No videos yet'} text={mine ? (isShort ? 'Upload a vertical clip to see it here.' : 'Upload your first video and it will appear here.') : `${c.fullName} has not published any ${isShort ? 'shorts' : 'videos'}.`}
            action={mine ? <Link to="/upload" className="btn btn-primary"><Upload size={17} />Upload</Link> : null} />
            : (<><div className={GRID}>{videos.map((v) => <VideoCard key={v._id} video={v} hideOwner />)}</div><LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => q.fetchNextPage()} /></>)}
    </>
  );
}

function PostsTab({ c, mine }) {
  const ui = useUI();
  const q = useTweets(c._id);
  const posts = q.data || [];
  return (
    <div className="mx-auto max-w-2xl">
      {mine && <button onClick={ui.openComposer} className="panel mb-5 flex w-full items-center gap-3 p-3.5 text-left text-mute hover:bg-raised"><PenLine size={18} />What is happening?</button>}
      {q.isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}</div>
        : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} />
          : posts.length === 0 ? <Empty icon={PenLine} title="No posts yet" text={mine ? 'Share a thought with your followers.' : `${c.fullName} has not posted anything.`} />
            : <div className="space-y-3">{posts.map((t) => <PostCard key={t._id} tweet={t} />)}</div>}
    </div>
  );
}

function PlaylistsTab({ c }) {
  const q = usePlaylists(c._id);
  const lists = q.data || [];
  if (q.isLoading) return <div className={GRID}>{Array.from({ length: 3 }, (_, i) => <VideoSkeleton key={i} />)}</div>;
  if (q.isError) return <ErrorState error={q.error} onRetry={q.refetch} />;
  if (!lists.length) return <Empty icon={ListVideo} title="No playlists" text="Playlists will appear here." />;
  return <div className={GRID}>{lists.map((p) => <PlaylistCard key={p._id} p={p} />)}</div>;
}

export function PlaylistCard({ p }) {
  const cover = p.videos?.[0]?.thumbnail;
  const n = p.totalVideos ?? p.videos?.length ?? 0;
  return (
    <Link to={`/playlist/${p._id}`} className="group block">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-raised">
        {cover ? <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" /> : <span className="grid h-full place-items-center text-mute"><ListVideo size={32} /></span>}
        <span className="absolute inset-y-0 right-0 flex w-2/5 flex-col items-center justify-center bg-black/65 text-white"><ListVideo size={22} /><span className="mt-1 text-sm font-bold">{n}</span></span>
      </div>
      <p className="mt-3 line-clamp-1 font-semibold">{p.name}</p>
      <p className="text-[13px] text-mute">{n} {n === 1 ? 'video' : 'videos'}</p>
    </Link>
  );
}

export default function Channel() {
  const { username, tab = 'videos' } = useParams();
  const { user } = useAuth();
  const q = useChannel(username);
  const c = q.data;
  useTitle(c?.fullName);
  const mine = user && c?._id === user._id;

  if (q.isError) return <div className="page"><ErrorState error={q.error} onRetry={q.refetch} title={q.error?.response?.status === 404 ? 'Channel not found' : 'Could not load this channel'} /></div>;

  const tabs = [{ key: 'videos', label: 'Videos' }, { key: 'shorts', label: 'Shorts' }, { key: 'posts', label: 'Posts' }, { key: 'playlists', label: 'Playlists' }, { key: 'about', label: 'About' }];
  const current = tabs.some((t) => t.key === tab) ? tab : 'videos';

  return (
    <div className="mx-auto max-w-[1480px] md:px-6 md:pt-6">
      <div className="h-32 overflow-hidden bg-raised sm:h-44 md:h-56 md:rounded-3xl xl:h-64">
        {c?.coverImage ? <img src={c.coverImage} alt="" className="h-full w-full object-cover" /> : <div className="bars h-full w-full opacity-70" />}
      </div>

      <div className="px-4 md:px-2">
        <div className="-mt-10 flex flex-wrap items-end gap-x-5 gap-y-3 md:-mt-14">
          <span className="relative z-10 rounded-full bg-bg ring-4 ring-bg">{c ? <Avatar src={c.avatar} name={c.fullName} size={96} className="md:!h-28 md:!w-28" /> : <Skeleton className="h-24 w-24 rounded-full" />}</span>
          <div className="min-w-0 flex-1 pb-1">
            {c ? (
              <>
                <h1 className="truncate font-title text-3xl md:text-4xl">{c.fullName}</h1>
                <p className="mt-0.5 text-sm text-mute">@{c.username}, {fmtNum(c.subscribersCount)} {c.subscribersCount === 1 ? 'follower' : 'followers'}, following {fmtNum(c.channelsSubscribedToCount)}</p>
              </>
            ) : <Skeleton className="h-9 w-56" />}
          </div>
          {c && (mine
            ? <div className="flex gap-2"><Link to="/settings" className="btn btn-quiet"><Settings size={17} />Edit profile</Link><Link to="/studio" className="btn btn-ink">Studio</Link></div>
            : <SubscribeButton channelId={c._id} subscribed={c.isSubscribed} />)}
        </div>

        <div className="mt-5"><Tabs items={tabs} value={current} to={(k) => `/c/${username}/${k === 'videos' ? '' : k}`.replace(/\/$/, '')} /></div>

        <div className="py-6">
          {!c ? <div className={GRID}>{Array.from({ length: 4 }, (_, i) => <VideoSkeleton key={i} />)}</div>
            : current === 'videos' ? <VideosTab c={c} mine={mine} isShort={false} />
              : current === 'shorts' ? <VideosTab c={c} mine={mine} isShort />
                : current === 'posts' ? <PostsTab c={c} mine={mine} />
                : current === 'playlists' ? <PlaylistsTab c={c} />
                  : (
                    <div className="mx-auto max-w-xl space-y-3">
                      <div className="panel flex items-center gap-3 p-4"><Calendar size={19} className="text-mute" /><span>Joined {fmtDate(c.createdAt, { year: 'numeric', month: 'long', day: 'numeric' }) || 'recently'}</span></div>
                      <div className="panel grid grid-cols-2 divide-x divide-line p-4 text-center">
                        <div><p className="font-title text-2xl">{fmtNum(c.subscribersCount)}</p><p className="text-sm text-mute">Followers</p></div>
                        <div><p className="font-title text-2xl">{fmtNum(c.channelsSubscribedToCount)}</p><p className="text-sm text-mute">Following</p></div>
                      </div>
                    </div>
                  )}
        </div>
      </div>
    </div>
  );
}
