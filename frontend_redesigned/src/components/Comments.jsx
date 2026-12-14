import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { ActionMenu, Avatar, Confirm, Empty, ErrorState, LoadMore, Skeleton, Spinner } from './ui';
import Like from './Like';
import { del, errMsg, patch, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useGate } from '../lib/gate';
import { useToast } from '../lib/toast';
import { useComments, useUid } from '../lib/queries';
import { fmtNum, flatPages, timeAgo } from '../lib/format';

function Item({ c, canModerate, onEdit, onDelete }) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(c.content);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const o = c.owner || {};
  const mine = user && o._id === user._id;

  const save = async () => {
    if (!text.trim()) return;
    if (text.trim() === c.content) { setEditing(false); return; }
    setBusy(true);
    if (await onEdit(c, text.trim())) setEditing(false);
    setBusy(false);
  };

  const menu = [
    mine && { label: 'Edit', icon: Pencil, onClick: () => { setText(c.content); setEditing(true); } },
    (mine || canModerate) && { label: 'Delete', icon: Trash2, danger: true, onClick: () => setConfirm(true) },
  ];

  return (
    <li className="flex gap-3">
      <Link to={`/c/${o.username}`}><Avatar src={o.avatar} name={o.fullName} size={36} /></Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 text-[13px]">
            <Link to={`/c/${o.username}`} className="font-bold">@{o.username}</Link>
            <span className="ml-2 text-mute">{timeAgo(c.createdAt)}{c.updatedAt && new Date(c.updatedAt) - new Date(c.createdAt) > 2000 ? ' (edited)' : ''}</span>
          </div>
          <ActionMenu items={menu} className="-mr-2 -mt-1.5" />
        </div>
        {editing ? (
          <div className="mt-1.5">
            <textarea className="field min-h-[72px] resize-y" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} autoFocus />
            <div className="mt-2 flex justify-end gap-2">
              <button className="btn btn-quiet btn-sm" onClick={() => setEditing(false)}>Cancel</button>
              <button className="btn btn-primary btn-sm" onClick={save} disabled={busy || !text.trim()}>{busy ? <Spinner size={15} /> : 'Save'}</button>
            </div>
          </div>
        ) : <p className="mt-0.5 whitespace-pre-wrap text-[15px]">{c.content}</p>}
        {!editing && <div className="-ml-2 mt-1"><Like kind="c" id={c._id} count={c.likesCount} liked={c.isLiked} label="like comments" /></div>}
      </div>
      <Confirm open={confirm} onClose={() => setConfirm(false)} title="Delete comment?" text="This comment will be removed for everyone."
        onConfirm={async () => { setBusy(true); await onDelete(c); setBusy(false); setConfirm(false); }} busy={busy} />
    </li>
  );
}

export default function Comments({ videoId, videoOwnerId, hideTitle = false }) {
  const { user } = useAuth();
  const gate = useGate();
  const toast = useToast();
  const qc = useQueryClient();
  const uid = useUid();
  const q = useComments(videoId);
  const key = ['comments', videoId, uid];
  const [text, setText] = useState('');
  const [focus, setFocus] = useState(false);
  const [sending, setSending] = useState(false);

  const comments = flatPages(q.data);
  const total = q.data?.pages?.[0]?.totalDocs ?? comments.length;

  // Edit the cached pages directly so the screen updates instantly without refetching.
  const patchCache = (fn, delta = 0) => qc.setQueryData(key, (old) => old && ({
    ...old,
    pages: old.pages.map((p, i) => ({ ...p, docs: fn(p.docs || [], i), totalDocs: i === 0 ? Math.max(0, (p.totalDocs ?? 0) + delta) : p.totalDocs })),
  }));

  const add = async () => {
    if (!gate('comment') || !text.trim()) return;
    setSending(true);
    try {
      const c = await post(`/comments/${videoId}`, { content: text.trim() });
      const mine = { ...c, owner: { _id: user._id, username: user.username, fullName: user.fullName, avatar: user.avatar }, likesCount: 0, isLiked: false };
      patchCache((docs, i) => (i === 0 ? [mine, ...docs] : docs), 1);
      setText(''); setFocus(false);
    } catch (e) { toast.error(errMsg(e)); } finally { setSending(false); }
  };

  const edit = async (c, content) => {
    try {
      const r = await patch(`/comments/c/${c._id}`, { content });
      patchCache((docs) => docs.map((d) => (d._id === c._id ? { ...d, content, updatedAt: r?.updatedAt || new Date().toISOString() } : d)));
      toast.ok('Comment updated'); return true;
    } catch (e) { toast.error(errMsg(e)); return false; }
  };

  const remove = async (c) => {
    try { await del(`/comments/c/${c._id}`); patchCache((docs) => docs.filter((d) => d._id !== c._id), -1); toast.ok('Comment deleted'); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <section aria-label="Comments">
      {!hideTitle && <h2 className="font-title text-xl">{fmtNum(total)} {total === 1 ? 'comment' : 'comments'}</h2>}

      <div className="mt-4 flex gap-3">
        <Avatar src={user?.avatar} name={user?.fullName || '?'} size={36} />
        <div className="min-w-0 flex-1">
          <textarea className="field min-h-[44px] resize-none py-2.5" rows={focus || text ? 3 : 1} placeholder={user ? 'Add a comment' : 'Sign in to add a comment'}
            value={text} maxLength={500} onFocus={() => { if (gate('comment')) setFocus(true); }} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) add(); }} aria-label="Add a comment" />
          {(focus || text) && user && (
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs text-mute">{text.length}/500, Ctrl+Enter to post</span>
              <div className="flex gap-2">
                <button className="btn btn-quiet btn-sm" onClick={() => { setText(''); setFocus(false); }}>Cancel</button>
                <button className="btn btn-primary btn-sm" onClick={add} disabled={sending || !text.trim()}>{sending ? <Spinner size={15} /> : 'Comment'}</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-6">
        {q.isLoading ? (
          <div className="space-y-5">{[0, 1, 2].map((i) => <div key={i} className="flex gap-3"><Skeleton className="h-9 w-9 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-32" /><Skeleton className="h-4 w-full" /></div></div>)}</div>
        ) : q.isError ? <ErrorState error={q.error} onRetry={q.refetch} title="Could not load comments" />
          : comments.length === 0 ? <Empty icon={MessageSquare} title="No comments yet" text="Start the conversation." />
            : <ul className="space-y-5">{comments.map((c) => <Item key={c._id} c={c} canModerate={user && videoOwnerId === user._id} onEdit={edit} onDelete={remove} />)}</ul>}
        <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => q.fetchNextPage()} />
      </div>
    </section>
  );
}
