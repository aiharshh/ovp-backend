import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, unwrap, errMsg } from '../lib/api';
import { ErrorBox } from '../components/ui';

// Direct-to-S3 flow: presigned URL -> PUT file -> confirm-upload.
function putToS3(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    x.setRequestHeader('Content-Type', file.type);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error(`S3 upload failed (${x.status})`)));
    x.onerror = () => reject(new Error('Network error while uploading. Check your bucket CORS settings.'));
    x.send(file);
  });
}

const getDuration = (file) =>
  new Promise((res) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); res(Math.round(v.duration) || 0); };
    v.onerror = () => res(0);
    v.src = URL.createObjectURL(file);
  });

async function presign(file) {
  const d = unwrap(await api.post('/videos/presigned-url', { fileName: file.name, fileType: file.type, folder: 'twitube' }));
  return {
    uploadUrl: d.uploadUrl || d.presignedUrl || d.signedUrl || d.url,
    fileUrl: d.fileUrl || d.publicUrl || d.objectUrl || d.location || (d.url || '').split('?')[0],
  };
}

export default function Upload() {
  const nav = useNavigate();
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [video, setVideo] = useState(null);
  const [thumb, setThumb] = useState(null);
  const [pct, setPct] = useState(0);
  const [stage, setStage] = useState('');
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!video || !thumb) return setErr('Choose both a video file and a thumbnail.');
    try {
      setStage('Preparing upload…');
      const duration = await getDuration(video);
      const [vp, tp] = await Promise.all([presign(video), presign(thumb)]);
      setStage('Uploading video…');
      await putToS3(vp.uploadUrl, video, (p) => setPct(Math.round(p * 90)));
      setStage('Uploading thumbnail…');
      await putToS3(tp.uploadUrl, thumb, () => setPct(95));
      setStage('Publishing…');
      const r = unwrap(await api.post('/videos/confirm-upload', { title, description: desc, videoUrl: vp.fileUrl, thumbnailUrl: tp.fileUrl, duration }));
      setPct(100);
      nav(r?._id ? `/watch/${r._id}` : '/studio');
    } catch (x) { setErr(errMsg(x)); setStage(''); setPct(0); }
  };

  const busy = !!stage;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-extrabold">Upload a video</h1>
      <form onSubmit={submit} className="card mt-6 space-y-4">
        <ErrorBox msg={err} />
        <input className="input" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <textarea className="input" rows={4} placeholder="Description" value={desc} onChange={(e) => setDesc(e.target.value)} required />
        <label className="block text-sm text-mist/70">Video file
          <input className="input mt-1" type="file" accept="video/*" onChange={(e) => setVideo(e.target.files[0])} />
        </label>
        <label className="block text-sm text-mist/70">Thumbnail
          <input className="input mt-1" type="file" accept="image/*" onChange={(e) => setThumb(e.target.files[0])} />
        </label>
        {busy && (
          <div>
            <div className="h-2 overflow-hidden rounded-full bg-ink-700"><div className="h-full bg-grad-main transition-all" style={{ width: `${pct}%` }} /></div>
            <p className="mt-2 text-sm text-mist/60">{stage} {pct}%</p>
          </div>
        )}
        <button className="btn btn-grad" disabled={busy}>{busy ? 'Working…' : 'Publish video'}</button>
      </form>
    </div>
  );
}
