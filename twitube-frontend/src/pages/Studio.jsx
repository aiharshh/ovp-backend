import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, unwrap, toList, errMsg, fmtViews, timeAgo } from '../lib/api';
import { Spinner, ErrorBox, Empty } from '../components/ui';

const label = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

export default function Studio() {
  const [stats, setStats] = useState(null);
  const [videos, setVideos] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.get('/dashboard/stats').then((r) => setStats(unwrap(r))).catch((e) => setErr(errMsg(e)));
    api.get('/dashboard/videos').then((r) => setVideos(toList(unwrap(r)))).catch((e) => setErr(errMsg(e)));
  }, []);

  const toggle = async (v) => {
    try { await api.patch(`/videos/toggle/publish/${v._id}`); setVideos(videos.map((x) => (x._id === v._id ? { ...x, isPublished: !x.isPublished } : x))); } catch (e) { setErr(errMsg(e)); }
  };
  const remove = async (v) => {
    if (!window.confirm(`Delete “${v.title}”? This can't be undone.`)) return;
    try { await api.delete(`/videos/${v._id}`); setVideos(videos.filter((x) => x._id !== v._id)); } catch (e) { setErr(errMsg(e)); }
  };

  const nums = stats ? Object.entries(stats).filter(([, v]) => typeof v === 'number') : [];
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-extrabold">Studio</h1>
        <Link to="/upload" className="btn btn-grad">Upload video</Link>
      </div>
      <ErrorBox msg={err} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {nums.map(([k, v]) => (
          <div key={k} className="card">
            <p className="bg-grad-main bg-clip-text font-display text-4xl font-extrabold text-transparent">{v.toLocaleString()}</p>
            <p className="mt-1 text-sm text-mist/60">{label(k)}</p>
          </div>
        ))}
      </div>
      {!videos ? <Spinner /> : videos.length === 0 ? <Empty title="No videos yet" hint="Upload your first video to see it here." /> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-mist/50"><tr><th className="py-2">Video</th><th>Status</th><th>Views</th><th>Date</th><th /></tr></thead>
            <tbody>
              {videos.map((v) => (
                <tr key={v._id} className="border-t border-ink-700/60">
                  <td className="py-3">
                    <Link to={`/watch/${v._id}`} className="flex items-center gap-3">
                      <img src={v.thumbnail} alt="" className="h-12 w-20 rounded-lg bg-ink-800 object-cover" />
                      <span className="font-semibold">{v.title}</span>
                    </Link>
                  </td>
                  <td><button onClick={() => toggle(v)} className={`rounded-full px-3 py-1 text-xs font-bold ${v.isPublished ? 'bg-volt/30 text-mist' : 'bg-sun text-ink-950'}`}>{v.isPublished ? 'Published' : 'Private'}</button></td>
                  <td>{fmtViews(v.views)}</td>
                  <td>{timeAgo(v.createdAt)}</td>
                  <td className="text-right"><button onClick={() => remove(v)} className="text-flare hover:underline">Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
