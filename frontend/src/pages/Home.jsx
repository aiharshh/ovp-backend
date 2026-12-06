import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Play, Sparkles, MessageCircle } from 'lucide-react';
import { get, toList, hasNext, ownerOf, idOf, fmtViews, errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePaged } from '../lib/hooks';
import { Avatar, Skeleton, VideoSkeletons, Empty, ErrorNote } from '../components/ui';
import VideoCard, { VideoGrid, Tilt } from '../components/VideoCard';
import Message from '../components/Message';
import Like from '../components/Like';
import { lazy, Suspense } from 'react';
const Scene3D = lazy(() => import('../components/Scene3D'));

export const isTweet = (x) => x.type === 'tweet' || (x.content && !x.title);
export const isVideo = (x) => x.type === 'video' || !!x.title;

export const TweetMessage = ({ t }) => (
  <Message owner={ownerOf(t)} time={t.createdAt} actions={<Like kind="t" id={t._id} count={t.likesCount || 0} />}>{t.content}</Message>
);

function Hero({ v, loading }) {
  if (loading) return <Skeleton className="h-[300px] !rounded-[32px] md:h-[340px]" />;
  if (!v) {
    return (
      <section className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#1a1040] via-[#3b1b8f] to-[#a21caf] p-8 text-white md:p-12">
        <div className="relative z-10 max-w-md">
          <h1 className="font-display text-4xl font-extrabold leading-[1.05] md:text-5xl">Be the first thing everyone watches.</h1>
          <p className="mt-3 text-white/80">Upload a video and it lands right here.</p>
          <Link to="/upload" className="btn mt-6 bg-white text-ink hover:bg-white/90">Upload a video</Link>
        </div>
        <Suspense fallback={null}><Scene3D className="absolute -right-10 top-0 h-full w-[60%] opacity-90" /></Suspense>
      </section>
    );
  }
  const o = ownerOf(v);
  return (
    <section className="relative isolate overflow-hidden rounded-[32px] text-white shadow-lift">
      <img src={v.thumbnail} alt="" className="absolute inset-0 -z-20 h-full w-full scale-110 object-cover blur-[2px]" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#140a33] via-[#140a33]/80 to-[#5b3df5]/25" />
      <div className="grid items-center gap-8 p-7 md:grid-cols-[1.2fr_1fr] md:p-12">
        <div>
          <span className="animate-rise inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur"><Sparkles size={13} />Most watched right now</span>
          <h1 className="animate-rise mt-4 line-clamp-3 font-display text-3xl font-extrabold leading-[1.05] md:text-[44px]" style={{ animationDelay: '80ms' }}>{v.title}</h1>
          <p className="animate-rise mt-3 line-clamp-2 max-w-lg text-sm text-white/80 md:text-base" style={{ animationDelay: '140ms' }}>{v.description}</p>
          <div className="animate-rise mt-6 flex flex-wrap items-center gap-3" style={{ animationDelay: '200ms' }}>
            <Link to={`/watch/${idOf(v)}`} className="btn btn-brand"><Play size={16} className="fill-current" />Watch now</Link>
            <Link to={`/c/${o.username}`} className="btn bg-white/15 text-white backdrop-blur hover:bg-white/25"><Avatar src={o.avatar} name={o.fullName} size={22} />{o.fullName || o.username}</Link>
            <span className="text-sm text-white/70">{fmtViews(v.views)}</span>
          </div>
        </div>
        <Link to={`/watch/${idOf(v)}`} className="hidden md:block" aria-label={`Watch ${v.title}`}>
          <Tilt max={12} className="aspect-video overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/30">
            <img src={v.thumbnail} alt="" className="h-full w-full rounded-[inherit] object-cover" />
            <span className="absolute inset-0 grid place-items-center"><span className="grid h-16 w-16 place-items-center rounded-full bg-white/90 text-volt shadow-xl" style={{ transform: 'translateZ(40px)' }}><Play size={26} className="ml-1 fill-current" /></span></span>
          </Tilt>
        </Link>
      </div>
    </section>
  );
}

export default function Home() {
  const { user } = useAuth();
  const feed = usePaged(async (p) => { const d = await get('/feed/explore', { page: p, limit: 12 }, 45000); return { items: toList(d), next: hasNext(d) }; }, []);
  const videos = feed.items.filter(isVideo);
  const tweets = feed.items.filter(isTweet);
  const featured = useMemo(() => videos.reduce((b, v) => (!b || (v.views || 0) > (b.views || 0) ? v : b), null), [feed.items]); // eslint-disable-line
  const rest = videos.filter((v) => v._id !== featured?._id);
  const first = feed.loading && !feed.items.length;

  return (
    <div className="mx-auto grid max-w-[1500px] gap-8 p-4 md:p-8 xl:grid-cols-[minmax(0,1fr)_330px]">
      <div className="min-w-0 space-y-9">
        <Hero v={featured} loading={first} />
        <ErrorNote msg={feed.error && errMsg(feed.error)} />
        <section>
          <h2 className="mb-4 font-display text-2xl font-bold">Fresh on TwiTube</h2>
          {first ? <VideoSkeletons /> : rest.length ? <VideoGrid items={rest} /> : <Empty title="No videos yet" hint="Upload the first one and it shows up here." />}
          {feed.next && <div className="mt-8 text-center"><button className="btn btn-soft" disabled={feed.loading} onClick={feed.more}>{feed.loading ? 'Loading…' : 'Load more'}</button></div>}
        </section>
      </div>
      <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
        <div className="card p-3">
          <h2 className="flex items-center gap-2 px-3 pb-2 pt-2 font-display text-lg font-bold"><MessageCircle size={18} className="text-orchid" />Community pulse</h2>
          {first ? <div className="space-y-3 p-3"><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
            : tweets.length ? tweets.slice(0, 8).map((t) => <TweetMessage key={t._id} t={t} />)
            : <p className="px-3 pb-4 text-sm text-mute">Creators’ short posts show up here.</p>}
        </div>
        {!user && (
          <div className="card bg-brand !border-0 p-5 text-white">
            <p className="font-display text-xl font-bold">Make it yours</p>
            <p className="mt-1 text-sm text-white/85">Follow creators, like, comment and build playlists.</p>
            <Link to="/register" className="btn mt-4 bg-white text-ink hover:bg-white/90">Create an account</Link>
          </div>
        )}
      </aside>
    </div>
  );
}
