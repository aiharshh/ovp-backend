import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp, ListPlus, Lock, MessageSquare, PictureInPicture2, Play, Settings2, Share2, X } from 'lucide-react';
import Comments from '../components/Comments';
import Like from '../components/Like';
import SubscribeButton from '../components/SubscribeButton';
import VideoCard from '../components/VideoCard';
import { Avatar, ErrorState, Skeleton, Spinner, VideoSkeleton } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useGate } from '../lib/gate';
import { useTitle } from '../lib/hooks';
import { usePlayer } from '../lib/player';
import { useComments, usePlaylist, useUid, useVideo, useVideoList } from '../lib/queries';
import { prefs } from '../lib/storage';
import { useToast } from '../lib/toast';
import { useUI } from '../lib/uictx';
import { flatPages, fmtNum, linkify, shareLink, timeAgo } from '../lib/format';

export default function Watch() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const listId = sp.get('list');
  const nav = useNavigate();
  const qc = useQueryClient();
  const uid = useUid();
  const { user } = useAuth();
  const p = usePlayer();
  const ui = useUI();
  const gate = useGate();
  const toast = useToast();
  const slot = useRef(null);
  const [more, setMore] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [count, setCount] = useState(null);          // autoplay-next countdown
  const [following, setFollowing] = useState(false);

  const q = useVideo(id);
  const v = q.data;
  const commentsQ = useComments(v?._id);
  const previewComments = flatPages(commentsQ.data);
  const totalComments = commentsQ.data?.pages?.[0]?.totalDocs ?? previewComments.length;
  const topComment = previewComments[0];
  useTitle(v?.title);

  // 1. Tell the app the Watch page is open (the mini player hides itself).
  useEffect(() => { p.setWatching(true); return () => p.setWatching(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Put the shared <video> into this page. On leaving, it parks until the mini player picks it up.
  useLayoutEffect(() => {
    const node = slot.current;
    if (!node) return undefined;
    p.attach(node); p.setControls(true);
    return () => p.release(node);
  }, [q.isError]); // eslint-disable-line react-hooks/exhaustive-deps

  // 3. Switching videos: stop the old one right away so two videos never play at once.
  useEffect(() => { if (p.current && p.current.id !== id) p.media().pause(); setCount(null); setMore(false); setCommentsOpen(false); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close mobile comments cleanly when user presses browser/phone Back button.
  useEffect(() => {
    if (!commentsOpen) return undefined;
    const onPop = () => setCommentsOpen(false);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [commentsOpen]);

  const openMobileComments = () => {
    window.history.pushState({ ttComments: true }, '');
    setCommentsOpen(true);
  };

  const closeMobileComments = () => {
    if (window.history.state?.ttComments) {
      window.history.back();
    } else {
      setCommentsOpen(false);
    }
  };

  // 4. Load the video into the player once we have its details.
  useEffect(() => {
    if (!v) return;
    p.load({ id: v._id, src: v.videoFile, poster: v.thumbnail, title: v.title, owner: { username: v.owner?.username, fullName: v.owner?.fullName } });
  }, [v?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setFollowing(!!v?.owner?.isSubscribed); }, [v?.owner?.isSubscribed, v?._id]);

  // ----- what plays next -----
  const playlist = usePlaylist(listId);
  const popular = useVideoList({ sortBy: 'views', limit: 12 });
  const related = useMemo(() => {
    const list = flatPages(popular.data).filter((x) => x._id !== id);
    const mine = v?.owner?._id;
    return [...list].sort((a, b) => Number(b.owner?._id === mine) - Number(a.owner?._id === mine)); // same channel first
  }, [popular.data, id, v?.owner?._id]);
  const items = playlist.data?.videos || [];
  const at = items.findIndex((x) => x._id === id);
  const inList = !!listId && at >= 0;
  const queue = inList ? items.slice(at + 1) : related;
  const next = queue[0];
  const nextHref = next ? `/watch/${next._id}${inList ? `?list=${listId}` : ''}` : null;

  // ----- autoplay next -----
  useEffect(() => { if (p.ended && nextHref && prefs.autoplayNext) setCount(5); else if (!p.ended) setCount(null); }, [p.ended, nextHref]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (count === null) return undefined;
    if (count <= 0) { nav(nextHref); return undefined; }
    const t = setTimeout(() => setCount((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  const patchVideo = (fn) => qc.setQueryData(['video', id, uid], (o) => (o ? fn(o) : o));
  const mine = user && v?.owner?._id === user._id;
  const subs = (v?.owner?.subscribersCount || 0) + (following ? 1 : 0) - (v?.owner?.isSubscribed ? 1 : 0);

  if (q.isError) return <div className="page"><ErrorState error={q.error} onRetry={q.refetch} title={q.error?.response?.status === 403 ? 'This video is private' : 'Could not open this video'} /></div>;

  return (
    <div className="mx-auto max-w-[1480px] md:px-6 md:pt-6 xl:grid xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-x-8 xl:[grid-template-rows:auto_auto_1fr]">
      {/* Player: sticks to the top on phones so you can read comments while it keeps playing */}
      <div className="sticky top-0 z-30 bg-black pt-[env(safe-area-inset-top)] md:relative md:overflow-hidden md:rounded-2xl md:pt-0 xl:col-start-1 xl:row-start-1">
        <div className="relative">
          <div ref={slot} className="player-host aspect-video w-full" />
          {q.isLoading && <div className="absolute inset-0 grid place-items-center text-white/80"><Spinner size={30} /></div>}
          {count !== null && next && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80 p-4 text-center text-white animate-fade-in">
              <p className="text-sm text-white/70">Up next in {count}</p>
              <p className="line-clamp-2 max-w-sm font-title text-lg">{next.title}</p>
              <div className="flex gap-2">
                <button className="btn btn-quiet btn-sm" onClick={() => setCount(null)}><X size={15} />Cancel</button>
                <button className="btn btn-primary btn-sm" onClick={() => nav(nextHref)}><Play size={15} className="fill-current" />Play now</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Details */}
      <section className="px-4 pt-3.5 md:px-0 xl:col-start-1 xl:row-start-2" aria-label="Video details">
        {!v ? (
          <div className="space-y-3"><Skeleton className="h-7 w-4/5" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-12 w-full" /></div>
        ) : (
          <>
            <h1 className="font-title text-[22px] leading-tight md:text-[28px]">{v.title}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[13px] text-mute">
              <span>{fmtNum(v.views)} views</span><span>{timeAgo(v.createdAt)}</span>
              {v.isPublished === false && <span className="inline-flex items-center gap-1 font-semibold text-warn"><Lock size={13} />Private</span>}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link to={`/c/${v.owner?.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar src={v.owner?.avatar} name={v.owner?.fullName} size={42} />
                <span className="min-w-0"><span className="block truncate font-bold leading-tight">{v.owner?.fullName}</span><span className="text-xs text-mute">{fmtNum(subs)} {subs === 1 ? 'follower' : 'followers'}</span></span>
              </Link>
              {mine
                ? <Link to="/studio" className="btn btn-quiet"><Settings2 size={17} />Manage</Link>
                : <SubscribeButton channelId={v.owner?._id} subscribed={v.owner?.isSubscribed} onChange={setFollowing} />}
            </div>

            <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
              <Like kind="v" id={v._id} variant="pill" liked={v.isLiked} count={v.likesCount || 0} label="like videos"
                onToggle={(on) => patchVideo((o) => ({ ...o, isLiked: on, likesCount: Math.max(0, (o.likesCount || 0) + (on ? 1 : -1)) }))} />
              <button className="btn btn-quiet" onClick={() => { if (gate('save videos')) ui.openSave(v); }}><ListPlus size={19} />Save</button>
              <button className="btn btn-quiet" onClick={async () => { const r = await shareLink(`/watch/${v._id}`, v.title); if (r === 'copied') toast.ok('Link copied'); }}><Share2 size={18} />Share</button>
              {document.pictureInPictureEnabled && <button className="btn btn-quiet hidden md:inline-flex" onClick={p.pip}><PictureInPicture2 size={18} />Pop out</button>}
            </div>

            <div className="mt-4 rounded-2xl bg-raised p-3.5">
              <p className={`whitespace-pre-wrap text-[14px] leading-relaxed ${more ? '' : 'line-clamp-2'}`}>
                {linkify(v.description || '').map((s, i) => s.t === 'link'
                  ? <a key={i} href={s.v} target="_blank" rel="noopener noreferrer nofollow" className="text-beam hover:underline">{s.v}</a>
                  : s.t === 'tag' ? <Link key={i} to={`/explore?q=${encodeURIComponent(s.v)}`} className="text-beam hover:underline">{s.v}</Link> : <span key={i}>{s.v}</span>)}
              </p>
              {(v.description || '').length > 110 && (
                <button className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-bold" onClick={() => setMore((m) => !m)}>
                  {more ? <>Show less <ChevronUp size={15} /></> : <>Show more <ChevronDown size={15} /></>}
                </button>
              )}
            </div>

            {/* Mobile/tablet YouTube-style collapsible comments teaser (above Up next) */}
            {!commentsOpen && (
              <button
                type="button"
                onClick={openMobileComments}
                className="mt-3 flex w-full flex-col gap-2 rounded-2xl bg-raised p-3.5 text-left transition-colors hover:bg-raised/80 xl:hidden"
                aria-label="Open comments"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-bold">
                    Comments <span className="ml-1 font-medium text-mute">{fmtNum(totalComments)}</span>
                  </span>
                  <ChevronRight size={16} className="text-mute" />
                </div>
                {topComment ? (
                  <div className="flex items-center gap-2.5">
                    <Avatar src={topComment.owner?.avatar} name={topComment.owner?.fullName} size={24} />
                    <p className="line-clamp-1 text-[13px] text-ink/90">{topComment.content}</p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[13px] text-mute">
                    <MessageSquare size={15} />
                    <span>Add a comment...</span>
                  </div>
                )}
              </button>
            )}
          </>
        )}
      </section>

      {/* Mobile/tablet expanded comments panel */}
      {v && commentsOpen && (
        <div className="px-4 pb-10 pt-2 md:px-0 xl:hidden">
          <div className="rounded-2xl border border-line bg-surface p-4">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <button type="button" onClick={closeMobileComments} className="inline-flex items-center gap-2 text-sm font-bold hover:text-beam" aria-label="Back to recommendations">
                <ArrowLeft size={18} />
                <span>Comments <span className="ml-1 font-medium text-mute">{fmtNum(totalComments)}</span></span>
              </button>
              <button type="button" onClick={closeMobileComments} className="icon-btn -mr-2" aria-label="Close comments">
                <X size={18} />
              </button>
            </div>
            <Comments videoId={v._id} videoOwnerId={v.owner?._id} hideTitle />
          </div>
        </div>
      )}

      {/* Up next */}
      <aside className={`${commentsOpen ? 'hidden xl:block' : ''} px-4 py-6 md:px-0 xl:col-start-2 xl:row-span-3 xl:row-start-1 xl:pt-0`} aria-label="Up next">
        <h2 className="mb-3 font-title text-xl">
          {inList ? <>{playlist.data.name}<span className="ml-2 text-sm font-medium text-mute">{at + 1} of {items.length}</span></> : 'Up next'}
        </h2>
        <div className="space-y-4">
          {popular.isLoading && !queue.length ? Array.from({ length: 5 }, (_, i) => <VideoSkeleton key={i} row />) : queue.slice(0, 12).map((x) => <VideoCard key={x._id} video={x} row listId={inList ? listId : undefined} />)}
          {!popular.isLoading && queue.length === 0 && <p className="text-sm text-mute">That is everything for now.</p>}
        </div>
      </aside>

      {/* Desktop Comments */}
      <div className="hidden px-4 pb-10 md:px-0 xl:col-start-1 xl:row-start-3 xl:block">
        <div className="mt-2 border-t border-line pt-6">{v && <Comments videoId={v._id} videoOwnerId={v.owner?._id} />}</div>
      </div>
    </div>
  );
}
