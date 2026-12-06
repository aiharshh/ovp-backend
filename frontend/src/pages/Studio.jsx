import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Film, Eye, Heart, Pencil, Trash2, EyeOff, Upload } from 'lucide-react';
import { get, send, bust, toList, errMsg, fmtNum, fmtViews, timeAgo, fmtDur } from '../lib/api';
import { useToast } from '../lib/toast';
import { Skeleton, ErrorNote, Empty, Modal, Field } from '../components/ui';

const refresh = () => ['/videos', '/feed', '/dashboard'].forEach(bust);

function EditModal({ v, onClose, onSaved }) {
  const toast = useToast();
  const [title, setTitle] = useState(v?.title || '');
  const [desc, setDesc] = useState(v?.description || '');
  const [thumb, setThumb] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setTitle(v?.title || ''); setDesc(v?.description || ''); setThumb(null); }, [v]);
  const save = async (e) => {
    e.preventDefault();
    if (!thumb) return toast('Pick a thumbnail, the server requires one on every edit', 'err');
    setBusy(true);
    try {
      const fd = new FormData(); fd.append('title', title.trim()); fd.append('description', desc.trim()); fd.append('thumbnail', thumb);
      const nv = await send('patch', `/videos/${v._id}`, fd); refresh(); onSaved(nv); toast('Saved'); onClose();
    } catch (x) { toast(errMsg(x), 'err'); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!v} onClose={onClose} title="Edit video">
      <form onSubmit={save} className="space-y-4">
        <Field label="Title"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required /></Field>
        <Field label="Description"><textarea className="input" rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} required /></Field>
        <Field label="New thumbnail (required)">
          <div className="flex items-center gap-3">
            <img src={thumb ? URL.createObjectURL(thumb) : v?.thumbnail} alt="" className="h-14 w-24 rounded-lg object-cover" />
            <input type="file" accept="image/*" onChange={(e) => setThumb(e.target.files[0])} className="text-sm" />
          </div>
        </Field>
        <button className="btn btn-brand w-full" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Modal>
  );
}

export default function Studio() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [videos, setVideos] = useState(null);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);

  useEffect(() => {
    get('/dashboard/stats', null, 15000).then(setStats).catch((e) => setErr(errMsg(e)));
    get('/dashboard/videos', null, 15000).then((d) => setVideos(toList(d))).catch((e) => setErr(errMsg(e)));
  }, []);

  const toggle = async (v) => {
    try { await send('patch', `/videos/toggle/publish/${v._id}`); refresh(); setVideos((x) => x.map((y) => (y._id === v._id ? { ...y, isPublished: !y.isPublished } : y))); toast(v.isPublished ? 'Video is now private' : 'Video is now public'); }
    catch (e) { toast(errMsg(e), 'err'); }
  };
  const remove = async () => {
    try { await send('delete', `/videos/${del._id}`); refresh(); setVideos((x) => x.filter((y) => y._id !== del._id)); toast('Deleted'); setDel(null); }
    catch (e) { toast(errMsg(e), 'err'); }
  };

  const cards = [['Subscribers', stats?.totalSubscribers, Users], ['Videos', stats?.totalVideos, Film], ['Views', stats?.totalViews, Eye], ['Likes', stats?.totalLikes, Heart]];
  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 md:p-8">
      <div className="flex items-center justify-between"><h1 className="font-display text-3xl font-extrabold">Studio</h1><Link to="/upload" className="btn btn-brand"><Upload size={16} />Upload</Link></div>
      <ErrorNote msg={err} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(([l, n, I]) => (
          <div key={l} className="card p-5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-raised text-orchid"><I size={18} /></span>
            {stats ? <p className="mt-3 font-display text-4xl font-extrabold text-brand">{fmtNum(n || 0)}</p> : <Skeleton className="mt-3 h-10 w-20" />}
            <p className="text-sm text-mute">{l}</p>
          </div>
        ))}
      </div>
      {!videos ? <Skeleton className="h-48" /> : videos.length === 0 ? <Empty icon={Film} title="No videos yet" hint="Upload your first one."><Link to="/upload" className="btn btn-brand">Upload</Link></Empty> : (
        <div className="card overflow-x-auto p-2">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-mute"><tr><th className="p-3">Video</th><th>Visibility</th><th>Views</th><th>Uploaded</th><th /></tr></thead>
            <tbody>
              {videos.map((v) => (
                <tr key={v._id} className="border-t border-line">
                  <td className="p-3"><Link to={`/watch/${v._id}`} className="flex items-center gap-3"><span className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-raised"><img src={v.thumbnail} alt="" className="h-full w-full object-cover" /><span className="absolute bottom-0.5 right-0.5 rounded bg-ink/75 px-1 text-[9px] font-bold text-paper">{fmtDur(v.duration)}</span></span><span className="line-clamp-2 font-semibold">{v.title}</span></Link></td>
                  <td><button onClick={() => toggle(v)} className={`btn btn-sm ${v.isPublished ? 'btn-soft' : 'bg-amber-400 text-ink'}`}>{v.isPublished ? <><Eye size={13} />Public</> : <><EyeOff size={13} />Private</>}</button></td>
                  <td>{fmtViews(v.views)}</td><td className="text-mute">{timeAgo(v.createdAt)}</td>
                  <td className="whitespace-nowrap pr-2 text-right">
                    <button onClick={() => setEdit(v)} aria-label="Edit" className="rounded-full p-2 text-mute hover:bg-raised hover:text-ink"><Pencil size={16} /></button>
                    <button onClick={() => setDel(v)} aria-label="Delete" className="rounded-full p-2 text-mute hover:bg-raised hover:text-flare"><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <EditModal v={edit} onClose={() => setEdit(null)} onSaved={(nv) => setVideos((x) => x.map((y) => (y._id === nv._id ? { ...y, ...nv } : y)))} />
      <Modal open={!!del} onClose={() => setDel(null)} title="Delete this video?">
        <p className="text-sm text-mute">“{del?.title}” and its files will be removed. This can’t be undone.</p>
        <div className="mt-5 flex justify-end gap-2"><button className="btn btn-soft" onClick={() => setDel(null)}>Cancel</button><button className="btn bg-flare text-white" onClick={remove}>Delete</button></div>
      </Modal>
    </div>
  );
}
