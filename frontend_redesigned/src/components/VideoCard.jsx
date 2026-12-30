import { Link } from 'react-router-dom';
import { ListPlus, Lock, Share2 } from 'lucide-react';
import { Avatar, ActionMenu, cx } from './ui';
import { fmtDur, fmtNum, shareLink, timeAgo } from '../lib/format';
import { progress } from '../lib/storage';
import { useGate } from '../lib/gate';
import { useToast } from '../lib/toast';
import { useUI } from '../lib/uictx';

/* Thumbnail + title + channel. `row` is the compact side-by-side version (lists, up next). */
export default function VideoCard({ video, row = false, listId, menu = true, hideOwner = false, className = '' }) {
  const gate = useGate();
  const toast = useToast();
  const ui = useUI();
  if (!video?._id) return null;
  const owner = video.owner || {};
  const href = video.isShort && !listId ? `/shorts?v=${video._id}` : `/watch/${video._id}${listId ? `?list=${listId}` : ''}`;
  const seen = progress.ratio(video._id);

  const items = menu ? [
    { label: 'Save to playlist', icon: ListPlus, onClick: () => { if (gate('save videos')) ui.openSave(video); } },
    { label: 'Share', icon: Share2, onClick: async () => { const r = await shareLink(`/watch/${video._id}`, video.title); if (r === 'copied') toast.ok('Link copied'); } },
  ] : [];

  const thumb = (
    <Link to={href} className={cx('relative block shrink-0 overflow-hidden bg-raised', row ? 'w-36 rounded-xl sm:w-44' : 'rounded-2xl')} tabIndex={-1} aria-hidden="true">
      <div className="aspect-video">
        {video.thumbnail && <img src={video.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />}
      </div>
      {video.duration > 0 && <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">{fmtDur(video.duration)}</span>}
      {video.isPublished === false && <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold text-white"><Lock size={11} />Private</span>}
      {video.isShort && video.isPublished !== false && <span className="absolute left-1.5 top-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold text-white">Short</span>}
      {seen > 0 && <span className="absolute inset-x-0 bottom-0 h-1 bg-black/40"><span className="block h-full bg-like" style={{ width: `${seen * 100}%` }} /></span>}
    </Link>
  );

  const meta = (
    <div className="flex flex-wrap gap-x-2 text-[13px] text-mute">
      <span>{fmtNum(video.views)} views</span>
      <span>{timeAgo(video.createdAt)}</span>
    </div>
  );

  if (row) {
    return (
      <div className={cx('group flex gap-3', className)}>
        {thumb}
        <div className="min-w-0 flex-1">
          <Link to={href} className="line-clamp-2 text-[15px] font-semibold leading-snug">{video.title}</Link>
          {!hideOwner && owner.username && <Link to={`/c/${owner.username}`} className="mt-0.5 block truncate text-[13px] text-mute hover:text-ink">{owner.fullName || owner.username}</Link>}
          {meta}
        </div>
        <ActionMenu items={items} className="-mr-2 shrink-0 self-start" />
      </div>
    );
  }

  return (
    <div className={cx('group', className)}>
      {thumb}
      <div className="mt-3 flex gap-3">
        {!hideOwner && owner.username && <Link to={`/c/${owner.username}`} className="mt-0.5 shrink-0" aria-label={owner.fullName}><Avatar src={owner.avatar} name={owner.fullName} size={36} /></Link>}
        <div className="min-w-0 flex-1">
          <Link to={href} className="line-clamp-2 text-[15px] font-semibold leading-snug">{video.title}</Link>
          {!hideOwner && owner.username && <Link to={`/c/${owner.username}`} className="mt-0.5 block truncate text-[13px] text-mute hover:text-ink">{owner.fullName || owner.username}</Link>}
          {meta}
        </div>
        <ActionMenu items={items} className="-mr-2 shrink-0 self-start" />
      </div>
    </div>
  );
}
