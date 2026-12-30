import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, Heart, ImagePlus, Lock, Pencil, Plus, Trash2, Upload, Users, Video } from 'lucide-react';
import { ActionMenu, Confirm, Empty, ErrorState, Field, Sheet, Skeleton, Spinner, Switch, cx } from '../components/ui';
import { api, del, errMsg, patch } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useStats, useStudioVideos } from '../lib/queries';
import { useToast } from '../lib/toast';
import { useTitle } from '../lib/hooks';
import { fmtDur, fmtNum, timeAgo } from '../lib/format';

function Stat({ icon: I, label, value, loading }) {
  return (
    <div className="panel p-4">
      <span className="mb-3 grid h-9 w-9 place-items-center rounded-xl bg-raised text-mute"><I size={18} /></span>
      {loading ? <Skeleton className="h-8 w-16" /> : <p className="font-title text-3xl leading-none">{fmtNum(value)}</p>}
      <p className="mt-1.5 text-sm text-mute">{label}</p>
    </div>
  );
}

function EditSheet({ video, onClose, onSaved }) {
  const toast = useToast();
  const [title, setTitle] = useState(video?.title || '');
  const [desc, setDesc] = useState(video?.description || '');
  const [thumb, setThumb] = useState(null);
  const [thumbPreview, setThumbPreview] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!thumb) { setThumbPreview(''); return undefined; }
    const u = URL.createObjectURL(thumb);
    setThumbPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [thumb]);
  if (!video) return null;
  const preview = thumbPreview || video.thumbnail;

  const save = async () => {
    if (!title.trim()) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('description', desc.trim() || title.trim());
      if (thumb) fd.append('thumbnail', thumb);   // optional: keeps the old one if you skip it
      await api.patch(`/videos/${video._id}`, fd, { timeout: 120000 });
      toast.ok('Video updated'); onSaved(); onClose();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Sheet open onClose={onClose} title="Edit video" wide
      footer={<div className="flex justify-end gap-2"><button className="btn btn-quiet" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy || !title.trim()}>{busy ? <Spinner /> : 'Save changes'}</button></div>}>
      <div className="space-y-4 pb-2">
        <Field label="Title"><input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} /></Field>
        <Field label="Description"><textarea className="field min-h-[110px]" value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
        <div>
          <span className="mb-1.5 block text-sm font-semibold">Thumbnail</span>
          <div className="flex items-center gap-4">
            <img src={preview} alt="" className="aspect-video w-40 rounded-xl bg-raised object-cover" />
            <label className="btn btn-quiet cursor-pointer"><ImagePlus size={17} />Change<input type="file" accept="image/*" hidden onChange={(e) => setThumb(e.target.files?.[0] || null)} /></label>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

export default function Studio() {
  useTitle('Studio');
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const stats = useStats();
  const list = useStudioVideos();
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const videos = (Array.isArray(list.data) ? list.data : list.data?.docs || []).filter((v) => filter === 'all' || (filter === 'public' ? v.isPublished : !v.isPublished));
  const total = Array.isArray(list.data) ? list.data.length : list.data?.docs?.length || 0;
  const refresh = () => ['studio', 'stats', 'videos', 'video', 'feed'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const toggle = async (v) => {
    const key = ['studio', user._id];
    qc.setQueryData(key, (old) => (Array.isArray(old) ? old.map((x) => (x._id === v._id ? { ...x, isPublished: !x.isPublished } : x)) : old)); // instant
    try { await patch(`/videos/toggle/publish/${v._id}`); toast.ok(v.isPublished ? 'Now private' : 'Now public'); refresh(); }
    catch (e) { toast.error(errMsg(e)); qc.invalidateQueries({ queryKey: key }); }
  };

  const remove = async () => {
    setBusy(true);
    try { await del(`/videos/${removing._id}`); toast.ok('Video deleted'); setRemoving(null); refresh(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-title text-3xl md:text-4xl">Studio</h1>
        <Link to="/upload" className="btn btn-primary"><Plus size={18} />Upload video</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={Video} label="Videos" value={stats.data?.totalVideos} loading={stats.isLoading} />
        <Stat icon={Eye} label="Total views" value={stats.data?.totalViews} loading={stats.isLoading} />
        <Stat icon={Heart} label="Likes" value={stats.data?.totalLikes} loading={stats.isLoading} />
        <Stat icon={Users} label="Followers" value={stats.data?.totalSubscribers} loading={stats.isLoading} />
      </div>

      <div className="mb-4 mt-9 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-title text-xl">Your videos</h2>
        <div className="flex gap-2">{['all', 'public', 'private'].map((f) => <button key={f} onClick={() => setFilter(f)} className={cx('chip capitalize', filter === f && 'chip-on')}>{f}</button>)}</div>
      </div>

      {list.isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}</div>
        : list.isError ? <ErrorState error={list.error} onRetry={list.refetch} />
          : videos.length === 0 ? <Empty icon={Upload} title={total ? 'Nothing in this filter' : 'Upload your first video'} text={total ? undefined : 'It takes less than a minute.'} action={total ? null : <Link to="/upload" className="btn btn-primary">Upload</Link>} />
            : (
              <ul className="space-y-3">
                {videos.map((v) => (
                  <li key={v._id} className="panel flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:gap-4">
                    <Link to={`/watch/${v._id}`} className="relative block aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-raised sm:w-44">
                      <img src={v.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />
                      {v.duration > 0 && <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold text-white">{fmtDur(v.duration)}</span>}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link to={`/watch/${v._id}`} className="line-clamp-2 font-semibold leading-snug">{v.title}</Link>
                      <p className="mt-1 text-[13px] text-mute">{fmtNum(v.views)} views, {timeAgo(v.createdAt)}</p>
                      {!v.isPublished && <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-warn"><Lock size={12} />Only you can see this</p>}
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <label className="flex items-center gap-2 text-sm font-semibold"><Switch checked={!!v.isPublished} onChange={() => toggle(v)} label={`Make ${v.title} ${v.isPublished ? 'private' : 'public'}`} />{v.isPublished ? 'Public' : 'Private'}</label>
                      <ActionMenu items={[{ label: 'Edit', icon: Pencil, onClick: () => setEditing(v) }, { label: 'Delete', icon: Trash2, danger: true, onClick: () => setRemoving(v) }]} />
                    </div>
                  </li>
                ))}
              </ul>
            )}

      {editing && <EditSheet key={editing._id} video={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
      <Confirm open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} busy={busy} title="Delete this video?" text={`"${removing?.title || ''}" and its comments and likes will be removed for good.`} />
    </div>
  );
}
