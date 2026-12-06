import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Trash2, ListVideo } from 'lucide-react';
import { get, send, bust, errMsg, ownerOf, fmtViews, fmtDur } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Skeleton, ErrorNote, Empty, Avatar } from '../components/ui';

export default function Playlist() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [p, setP] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { setP(null); get(`/playlists/${id}`, null, 15000).then(setP).catch((e) => setErr(errMsg(e))); }, [id]);
  if (err) return <div className="mx-auto max-w-xl p-8"><ErrorNote msg={err} /></div>;
  if (!p) return <div className="space-y-4 p-8"><Skeleton className="h-32 max-w-2xl" /></div>;
  const mine = user?._id === (p.owner?._id || p.owner);
  const vids = (p.videos || []).filter((v) => v && (mine || v.isPublished !== false));
  const remove = async (vid) => { try { await send('patch', `/playlists/remove/${vid}/${id}`); bust('/playlists'); setP((x) => ({ ...x, videos: x.videos.filter((v) => v._id !== vid) })); } catch (e) { toast(errMsg(e), 'err'); } };
  const del = async () => { if (!confirm('Delete this playlist?')) return; try { await send('delete', `/playlists/${id}`); bust('/playlists'); nav('/library/playlists'); } catch (e) { toast(errMsg(e), 'err'); } };
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-8">
      <header className="card bg-brand !border-0 p-6 text-white md:p-8">
        <p className="flex items-center gap-2 text-sm font-semibold text-white/80"><ListVideo size={16} />Playlist · {vids.length} videos</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold">{p.name}</h1>
        <p className="mt-1 text-white/85">{p.description}</p>
        <div className="mt-4 flex items-center justify-between">
          <Link to={`/c/${p.owner?.username}`} className="flex items-center gap-2 text-sm font-semibold"><Avatar src={p.owner?.avatar} name={p.owner?.fullName} size={26} />{p.owner?.fullName}</Link>
          {mine && <button onClick={del} className="btn btn-sm bg-white/15 text-white hover:bg-white/25"><Trash2 size={14} />Delete</button>}
        </div>
      </header>
      {vids.length === 0 ? <Empty icon={ListVideo} title="Nothing in here yet" hint="Use Save on any video to add it." /> : (
        <ol className="space-y-2">
          {vids.map((v, i) => (
            <li key={v._id} className="group flex items-center gap-4 rounded-2xl p-2 hover:bg-raised/70">
              <span className="w-6 text-center text-sm font-bold text-mute">{i + 1}</span>
              <Link to={`/watch/${v._id}`} className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-xl bg-raised"><img src={v.thumbnail} alt="" className="h-full w-full object-cover" /><span className="absolute bottom-1 right-1 rounded-md bg-ink/75 px-1 text-[10px] font-bold text-paper">{fmtDur(v.duration)}</span></Link>
              <div className="min-w-0 flex-1"><Link to={`/watch/${v._id}`} className="line-clamp-2 font-display font-semibold">{v.title}</Link><p className="text-xs text-mute">{ownerOf(v).fullName} · {fmtViews(v.views)}</p></div>
              {mine && <button onClick={() => remove(v._id)} aria-label="Remove from playlist" className="rounded-full p-2 text-mute opacity-0 hover:bg-surface hover:text-flare group-hover:opacity-100"><Trash2 size={16} /></button>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
