import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ListPlus, Play, Upload, Video, X } from 'lucide-react';
import FeedBlocks, { GRID } from '../components/FeedBlocks';
import InstallPrompt from '../components/InstallPrompt';
import { Avatar, Empty, ErrorState, LoadMore, VideoSkeleton } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useExploreFeed } from '../lib/queries';
import { useGate } from '../lib/gate';
import { useUI } from '../lib/uictx';
import { flatPages, fmtDur, fmtNum, timeAgo } from '../lib/format';
import { progress } from '../lib/storage';
import { useTitle } from '../lib/hooks';

function ContinueWatching() {
  const [list, setList] = useState(() => progress.unfinished(8));
  if (!list.length) return null;
  return (
    <section className="mb-8" aria-label="Continue watching">
      <h2 className="mb-3 font-title text-xl">Continue watching</h2>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 md:mx-0 md:px-0">
        {list.map((v) => (
          <div key={v.id} className="group relative w-[220px] shrink-0 snap-start md:w-[250px]">
            <Link to={`/watch/${v.id}`} className="block">
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-raised">
                {v.thumb && <img src={v.thumb} alt="" loading="lazy" className="h-full w-full object-cover" />}
                <span className="absolute inset-x-0 bottom-0 h-1 bg-black/40"><span className="block h-full bg-like" style={{ width: `${Math.min(100, (v.t / v.d) * 100)}%` }} /></span>
                <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold text-white">{fmtDur(v.d - v.t)} left</span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm font-semibold leading-snug">{v.title}</p>
              <p className="truncate text-xs text-mute">{v.owner?.fullName || v.owner?.username}</p>
            </Link>
            <button className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white opacity-100 md:opacity-0 md:group-hover:opacity-100"
              aria-label="Remove from continue watching" onClick={() => { progress.remove(v.id); setList(progress.unfinished(8)); }}><X size={15} /></button>
          </div>
        ))}
      </div>
    </section>
  );
}

function Featured({ v }) {
  const gate = useGate();
  const ui = useUI();
  return (
    <section className="mb-9 hidden gap-7 md:grid md:grid-cols-[1.35fr_1fr] md:items-center" aria-label="Featured video">
      <Link to={`/watch/${v._id}`} className="group relative block overflow-hidden rounded-3xl bg-raised" tabIndex={-1} aria-hidden="true">
        <div className="aspect-video"><img src={v.thumbnail} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" /></div>
        <span className="absolute inset-0 grid place-items-center bg-gradient-to-t from-black/40 to-transparent opacity-0 transition-opacity group-hover:opacity-100">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-white text-black"><Play size={28} className="ml-1 fill-current" /></span>
        </span>
      </Link>
      <div className="min-w-0">
        <h1 className="line-clamp-3 font-title text-3xl leading-[1.08] xl:text-[40px]">{v.title}</h1>
        <Link to={`/c/${v.owner?.username}`} className="mt-4 flex items-center gap-2.5">
          <Avatar src={v.owner?.avatar} name={v.owner?.fullName} size={32} />
          <span className="text-sm font-semibold">{v.owner?.fullName}</span>
        </Link>
        <p className="mt-1 text-sm text-mute">{fmtNum(v.views)} views, {timeAgo(v.createdAt)}, {fmtDur(v.duration)}</p>
        <p className="mt-3 line-clamp-3 text-[15px] text-mute">{v.description}</p>
        <div className="mt-5 flex gap-2">
          <Link to={`/watch/${v._id}`} className="btn btn-primary"><Play size={17} className="fill-current" />Watch now</Link>
          <button className="btn btn-quiet" onClick={() => { if (gate('save videos')) ui.openSave(v); }}><ListPlus size={17} />Save</button>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  useTitle('');
  const { user } = useAuth();
  const q = useExploreFeed();
  const items = flatPages(q.data);
  const firstVideo = items.find((i) => i.type === 'video');

  return (
    <div className="page">
      <div className="mb-6 md:hidden"><InstallPrompt /></div>
      {user && <ContinueWatching />}

      {q.isLoading ? (
        <div className={GRID}>{Array.from({ length: 8 }, (_, i) => <VideoSkeleton key={i} />)}</div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={q.refetch} title="Could not load your feed" />
      ) : items.length === 0 ? (
        <Empty icon={Video} title="Nothing here yet" text="Be the first to share something on TwiTube."
          action={<Link to="/upload" className="btn btn-primary"><Upload size={17} />Upload a video</Link>} />
      ) : (
        <>
          {firstVideo && <Featured v={firstVideo} />}
          <FeedBlocks items={items} hideFirstOnDesktop={!!firstVideo} />
          <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => q.fetchNextPage()} />
        </>
      )}
    </div>
  );
}
