import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Share2, Trash2 } from 'lucide-react';
import { Avatar, ActionMenu, Confirm, Spinner, cx } from './ui';
import Like from './Like';
import { del, errMsg, patch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { linkify, shareLink, timeAgo } from '../lib/format';

function Body({ text, clamp }) {
  return (
    <p className={cx('mt-2 whitespace-pre-wrap text-[15px] leading-relaxed', clamp && 'line-clamp-5')}>
      {linkify(text).map((p, i) => p.t === 'link'
        ? <a key={i} href={p.v} target="_blank" rel="noopener noreferrer nofollow" className="text-beam underline-offset-2 hover:underline">{p.v}</a>
        : p.t === 'tag'
          ? <Link key={i} to={`/explore?q=${encodeURIComponent(p.v)}`} className="text-beam hover:underline">{p.v}</Link>
          : <span key={i}>{p.v}</span>)}
    </p>
  );
}

/* A community post. `compact` is the narrow version used in the horizontal strip on Home. */
export default function PostCard({ tweet, compact = false, className = '' }) {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(tweet.content);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [removing, setRemoving] = useState(false);
  const owner = tweet.owner || {};
  const mine = user && owner._id === user._id;
  const refresh = () => { qc.invalidateQueries({ queryKey: ['tweets'] }); qc.invalidateQueries({ queryKey: ['feed'] }); };

  const save = async () => {
    if (!text.trim() || text.trim() === tweet.content) { setEditing(false); return; }
    setSaving(true);
    try { await patch(`/tweets/${tweet._id}`, { content: text.trim() }); toast.ok('Post updated'); setEditing(false); refresh(); }
    catch (e) { toast.error(errMsg(e)); } finally { setSaving(false); }
  };
  const remove = async () => {
    setRemoving(true);
    try { await del(`/tweets/${tweet._id}`); toast.ok('Post deleted'); setConfirm(false); refresh(); }
    catch (e) { toast.error(errMsg(e)); setRemoving(false); }
  };

  const menu = !compact && mine ? [
    { label: 'Edit', icon: Pencil, onClick: () => { setText(tweet.content); setEditing(true); } },
    { label: 'Delete', icon: Trash2, danger: true, onClick: () => setConfirm(true) },
  ] : [];

  return (
    <article className={cx('panel p-4', className)}>
      <header className="flex items-center gap-3">
        <Link to={`/c/${owner.username}`}><Avatar src={owner.avatar} name={owner.fullName} size={38} /></Link>
        <div className="min-w-0 flex-1">
          <Link to={`/c/${owner.username}`} className="block truncate text-sm font-bold leading-tight">{owner.fullName || owner.username}</Link>
          <span className="text-xs text-mute">@{owner.username}, {timeAgo(tweet.createdAt)}{tweet.updatedAt && new Date(tweet.updatedAt) - new Date(tweet.createdAt) > 2000 ? ' (edited)' : ''}</span>
        </div>
        <ActionMenu items={menu} className="-mr-2" />
      </header>

      {editing ? (
        <div className="mt-3">
          <textarea className="field min-h-[96px] resize-y" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} autoFocus />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-mute">{text.length}/500</span>
            <div className="flex gap-2">
              <button className="btn btn-quiet btn-sm" onClick={() => setEditing(false)}>Cancel</button>
              <button className="btn btn-primary btn-sm" onClick={save} disabled={saving || !text.trim()}>{saving ? <Spinner size={15} /> : 'Save'}</button>
            </div>
          </div>
        </div>
      ) : <Body text={tweet.content} clamp={compact} />}

      <footer className="-mb-1 mt-3 flex items-center gap-1 text-mute">
        <Like kind="t" id={tweet._id} count={tweet.likesCount || 0} liked={tweet.isLiked} label="like posts" />
        <button className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold hover:bg-raised" aria-label="Share post"
          onClick={async () => { const r = await shareLink(`/c/${owner.username}/posts`, `${owner.fullName} on TwiTube`); if (r === 'copied') toast.ok('Link copied'); }}>
          <Share2 size={16} />Share
        </button>
      </footer>

      <Confirm open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} busy={removing} title="Delete this post?" text="This also removes its likes. You cannot undo it." />
    </article>
  );
}
