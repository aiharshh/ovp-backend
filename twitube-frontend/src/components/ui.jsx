import { Link } from 'react-router-dom';
import { asVideo, ownerOf, idOf, fmtViews, fmtDur, timeAgo } from '../lib/api';

export const Spinner = () => (
  <div className="flex justify-center py-16">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-ink-700 border-t-discord-blurple" />
  </div>
);

export const Empty = ({ title, hint, children }) => (
  <div className="card mx-auto max-w-md text-center">
    <p className="text-lg font-semibold text-white">{title}</p>
    {hint && <p className="mt-1 text-sm text-[#949ba4]">{hint}</p>}
    {children && <div className="mt-4">{children}</div>}
  </div>
);

export const ErrorBox = ({ msg }) =>
  msg ? <p role="alert" className="rounded border border-discord-red/40 bg-discord-red/15 px-4 py-3 text-sm text-red-300">{msg}</p> : null;

export const Avatar = ({ src, name = '?', size = 36 }) =>
  src ? (
    <img src={src} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover" />
  ) : (
    <div style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full bg-discord-blurple text-xs font-bold text-white">
      {name[0]?.toUpperCase()}
    </div>
  );

export function VideoCard({ item }) {
  const v = asVideo(item);
  const o = ownerOf(v);
  const id = idOf(v);
  if (!id) return null;
  return (
    <article className="group rounded-lg bg-ink-900/70 p-2.5 transition hover:bg-ink-900">
      <Link to={`/watch/${id}`} className="relative block aspect-video overflow-hidden rounded-md bg-ink-950">
        {v.thumbnail && <img src={v.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]" />}
        {v.duration > 0 && (
          <span className="absolute bottom-1.5 right-1.5 rounded bg-ink-950/90 px-1.5 py-0.5 text-[11px] font-semibold text-white">{fmtDur(v.duration)}</span>
        )}
        {v.isPublished === false && (
          <span className="absolute left-1.5 top-1.5 rounded bg-sun px-2 py-0.5 text-[11px] font-bold text-ink-950">Private</span>
        )}
      </Link>
      <div className="mt-3 flex gap-2.5 px-0.5">
        <Link to={o.username ? `/c/${o.username}` : '#'} className="mt-0.5"><Avatar src={o.avatar} name={o.fullName || o.username} size={34} /></Link>
        <div className="min-w-0">
          <Link to={`/watch/${id}`} className="line-clamp-2 text-[14px] font-semibold leading-snug text-white group-hover:text-[#00a8fc]">{v.title}</Link>
          <p className="mt-0.5 text-xs text-[#949ba4]">{o.fullName || o.username}</p>
          <p className="text-[11px] text-[#80848e]">{fmtViews(v.views)} · {timeAgo(v.createdAt)}</p>
        </div>
      </div>
    </article>
  );
}

export const VideoGrid = ({ items }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
    {items.map((v, i) => <VideoCard key={idOf(asVideo(v)) || i} item={v} />)}
  </div>
);

export function TweetCard({ tweet, onDelete, onLike }) {
  const o = ownerOf(tweet);
  return (
    <div className="flex gap-3.5 rounded-lg px-3 py-2.5 transition hover:bg-ink-900/80">
      <Avatar src={o.avatar} name={o.fullName || o.username} size={40} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-[15px] font-semibold text-white">{o.fullName || o.username || 'You'}</span>
          <span className="text-xs text-[#949ba4]">{timeAgo(tweet.createdAt)}</span>
        </div>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] text-[#dbdee1]">{tweet.content}</p>
        {(onLike || onDelete) && (
          <div className="mt-2 flex gap-4 text-xs font-medium text-[#949ba4]">
            {onLike && <button onClick={onLike} className="hover:text-white">♥ Like</button>}
            {onDelete && <button onClick={onDelete} className="hover:text-discord-red">Delete</button>}
          </div>
        )}
      </div>
    </div>
  );
}

export const Tabs = ({ tabs, value, onChange }) => (
  <div role="tablist" className="inline-flex rounded bg-ink-950 p-1">
    {tabs.map((t) => (
      <button
        key={t}
        role="tab"
        aria-selected={value === t}
        onClick={() => onChange(t)}
        className={`rounded px-3.5 py-1 text-xs font-semibold transition ${
          value === t ? 'bg-discord-blurple text-white' : 'text-[#949ba4] hover:text-white'
        }`}
      >
        {t}
      </button>
    ))}
  </div>
);
