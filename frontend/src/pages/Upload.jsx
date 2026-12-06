import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, Film, ImageIcon } from 'lucide-react';
import { send, bust, errMsg } from '../lib/api';
import { ErrorNote, Field } from '../components/ui';

const MIME = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const mimeOf = (f) => f.type || MIME[f.name.split('.').pop().toLowerCase()] || '';

// Direct-to-S3: presigned URL -> PUT (with progress) -> confirm-upload.
const putToS3 = (url, file, type, onProgress) => new Promise((resolve, reject) => {
  const x = new XMLHttpRequest();
  x.open('PUT', url);
  x.setRequestHeader('Content-Type', type);
  x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
  x.onload = () => (x.status < 300 ? resolve() : reject(new Error(`Storage rejected the upload (${x.status}).`)));
  x.onerror = () => reject(new Error('Upload blocked. Your S3 bucket CORS must allow PUT from this site.'));
  x.send(file);
});

// Grab a frame from the video as the default thumbnail + read its duration.
const probe = (file) => new Promise((resolve) => {
  const url = URL.createObjectURL(file), v = document.createElement('video');
  v.muted = true; v.preload = 'metadata'; v.src = url;
  v.onloadedmetadata = () => { v.currentTime = Math.min(1.5, (v.duration || 2) * 0.15); };
  v.onseeked = () => {
    const c = document.createElement('canvas'), w = Math.min(1280, v.videoWidth || 1280);
    c.width = w; c.height = Math.round(w * ((v.videoHeight || 720) / (v.videoWidth || 1280)));
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    c.toBlob((b) => { resolve({ duration: Math.round(v.duration) || 0, thumb: b ? new File([b], 'thumbnail.jpg', { type: 'image/jpeg' }) : null }); URL.revokeObjectURL(url); }, 'image/jpeg', 0.85);
  };
  v.onerror = () => resolve({ duration: 0, thumb: null });
});

export default function Upload() {
  const nav = useNavigate();
  const [video, setVideo] = useState(null);
  const [thumb, setThumb] = useState(null);
  const [duration, setDuration] = useState(0);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [stage, setStage] = useState('');
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef(null);

  const pick = async (f) => {
    if (!f) return;
    if (!mimeOf(f).startsWith('video/') || !MIME[f.name.split('.').pop().toLowerCase()]) return setErr('Use an MP4, MOV, WebM or MKV video.');
    setErr(''); setVideo(f); if (!title) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    const p = await probe(f); setDuration(p.duration); if (p.thumb) setThumb(p.thumb);
  };

  const presign = async (file) => send('post', '/videos/presigned-url', { fileName: file.name, fileType: mimeOf(file), folder: 'twitube' });

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!video) return setErr('Choose a video first.');
    if (!thumb) return setErr('Add a thumbnail image (we could not grab one from the video).');
    if (!mimeOf(thumb).startsWith('image/')) return setErr('Thumbnail must be JPG, PNG or WebP.');
    try {
      setStage('Preparing'); setPct(2);
      const [vp, tp] = await Promise.all([presign(video), presign(thumb)]);
      setStage('Uploading video');
      await putToS3(vp.uploadUrl, video, mimeOf(video), (p) => setPct(Math.round(5 + p * 85)));
      setStage('Uploading thumbnail');
      await putToS3(tp.uploadUrl, thumb, mimeOf(thumb), () => setPct(94));
      setStage('Publishing'); setPct(97);
      const r = await send('post', '/videos/confirm-upload', { title: title.trim(), description: desc.trim() || title.trim(), videoUrl: vp.publicUrl, thumbnailUrl: tp.publicUrl, duration });
      ['/videos', '/feed', '/dashboard'].forEach(bust);
      setPct(100); nav(r?._id ? `/watch/${r._id}` : '/studio');
    } catch (x) { setErr(x.response ? errMsg(x) : x.message); setStage(''); setPct(0); }
  };
  const busy = !!stage;
  const thumbUrl = thumb && URL.createObjectURL(thumb);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-8">
      <h1 className="font-display text-3xl font-extrabold">Upload a video</h1>
      <form onSubmit={submit} className="space-y-5">
        <ErrorNote msg={err} />
        {!video ? (
          <button type="button" onClick={() => input.current.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
            className={`card flex w-full flex-col items-center gap-3 border-2 border-dashed px-6 py-16 text-center transition ${drag ? 'border-orchid bg-raised' : 'hover:border-orchid'}`}>
            <span className="grid h-16 w-16 place-items-center rounded-3xl bg-brand text-white shadow-lift"><UploadCloud size={28} /></span>
            <span className="font-display text-xl font-bold">Drop a video here</span>
            <span className="text-sm text-mute">or click to browse · MP4, MOV, WebM, MKV</span>
          </button>
        ) : (
          <div className="card flex items-center gap-4 p-4">
            {thumbUrl ? <img src={thumbUrl} alt="" className="h-20 w-36 rounded-xl object-cover" /> : <span className="grid h-20 w-36 place-items-center rounded-xl bg-raised text-mute"><Film /></span>}
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{video.name}</p><p className="text-sm text-mute">{(video.size / 1048576).toFixed(1)} MB{duration ? ` · ${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, '0')}` : ''}</p></div>
            <button type="button" disabled={busy} onClick={() => { setVideo(null); setThumb(null); }} className="btn btn-soft btn-sm">Change</button>
          </div>
        )}
        <input ref={input} type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mkv" className="sr-only" onChange={(e) => pick(e.target.files[0])} />
        <Field label="Title"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} /></Field>
        <Field label="Description"><textarea className="input" rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={2000} /></Field>
        <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-mute hover:text-ink"><ImageIcon size={18} className="text-orchid" />Use a custom thumbnail instead
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files[0] && setThumb(e.target.files[0])} /></label>
        {busy && (
          <div>
            <div className="h-2.5 overflow-hidden rounded-full bg-raised"><div className="h-full bg-brand transition-all duration-300" style={{ width: `${pct}%` }} /></div>
            <p className="mt-2 text-sm font-semibold text-mute">{stage}… {pct}%</p>
          </div>
        )}
        <button className="btn btn-brand !px-8 !py-3" disabled={busy || !video}>{busy ? 'Working…' : 'Publish'}</button>
      </form>
    </div>
  );
}
