import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clapperboard, FileVideo, ImagePlus, Lock, Globe, UploadCloud, Video, X } from 'lucide-react';
import { Field, Segmented, Spinner, cx } from '../components/ui';
import { api, errMsg, patch, post } from '../lib/api';
import { useToast } from '../lib/toast';
import { useTitle } from '../lib/hooks';
import { fmtDur } from '../lib/format';

const OK_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'];

// Opens the video in memory to read its length and to grab a still frame for the thumbnail.
function openVideo(url) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.preload = 'auto'; v.muted = true; v.playsInline = true; v.src = url;
    v.onloadedmetadata = () => resolve(v);
    v.onerror = () => reject(new Error('This file could not be read as a video.'));
  });
}
function frameAt(v, t) {
  return new Promise((resolve, reject) => {
    const draw = () => {
      const w = Math.min(1280, v.videoWidth || 1280);
      const h = Math.round(w * ((v.videoHeight || 720) / (v.videoWidth || 1280)));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(v, 0, 0, w, h);
      c.toBlob((b) => (b ? resolve(new File([b], 'thumbnail.jpg', { type: 'image/jpeg' })) : reject(new Error('No frame'))), 'image/jpeg', 0.86);
    };
    v.onseeked = draw;
    v.currentTime = Math.max(0, Math.min(t, (v.duration || t) - 0.1));
  });
}

export default function Upload() {
  useTitle('Upload');
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const input = useRef(null);
  const probe = useRef(null);
  const abort = useRef(null);
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');
  const [duration, setDuration] = useState(0);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [isPublic, setPublic] = useState(true);
  const [isShort, setIsShort] = useState(false);
  const [thumb, setThumb] = useState(null);
  const [thumbUrl, setThumbUrl] = useState('');
  const [frame, setFrame] = useState(10);          // percent along the video
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [stage, setStage] = useState('');
  const [drag, setDrag] = useState(false);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => () => { if (thumbUrl) URL.revokeObjectURL(thumbUrl); }, [thumbUrl]);
  useEffect(() => {
    if (!busy) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  const setThumbnail = useCallback((f) => { setThumb(f); setThumbUrl(f ? URL.createObjectURL(f) : ''); }, []);

  const pick = async (f) => {
    setError('');
    if (!f) return;
    if (!OK_TYPES.includes(f.type)) { setError('Please choose an MP4, MOV, WebM or MKV video.'); return; }
    const u = URL.createObjectURL(f);
    try {
      const v = await openVideo(u);
      probe.current = v;
      const len = Number.isFinite(v.duration) ? v.duration : 0;
      const vertical = (v.videoHeight || 0) > (v.videoWidth || 0);
      setFile(f); setUrl(u); setDuration(len); setIsShort(vertical && len > 0 && len <= 120);
      setTitle((t) => t || f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
      setFrame(10);
      try { setThumbnail(await frameAt(v, (v.duration || 10) * 0.1)); } catch { /* user can upload an image instead */ }
    } catch (e) { URL.revokeObjectURL(u); setError(e.message); }
  };

  const grab = async (percent) => {
    setFrame(percent);
    if (!probe.current) return;
    try { setThumbnail(await frameAt(probe.current, (probe.current.duration || 10) * (percent / 100))); } catch { /* ignore */ }
  };

  const reset = () => { setFile(null); setUrl(''); setThumbnail(null); setDuration(0); setIsShort(false); setTitle(''); setDesc(''); setError(''); probe.current = null; };

  const putToStorage = (uploadUrl, blob, onProgress, signal, contentType) =>
    // Plain axios on purpose: S3 must NOT receive our Authorization header.
    axios.put(uploadUrl, blob, {
      headers: { 'Content-Type': contentType || blob.type },
      onUploadProgress: (e) => e.total && onProgress?.(e.loaded / e.total),
      signal,
      timeout: 0,
    });

  const presign = (f, folder) => post('/videos/presigned-url', { fileName: f.name, fileType: f.type, folder });

  // S3 Multipart upload for files >= 10 MB (5 MB min part size required by S3)
  const uploadMultipart = async (f, onProgress, signal, onSession) => {
    const CHUNK_SIZE = 5 * 1024 * 1024;
    const totalParts = Math.ceil(f.size / CHUNK_SIZE);
    const { uploadId, fileKey, publicUrl } = await post('/videos/multipart/start', {
      fileName: f.name,
      fileType: f.type,
      folder: 'videos',
    });
    onSession({ fileKey, uploadId });

    const partProgress = new Array(totalParts).fill(0);
    const updateTotal = () => {
      const doneBytes = partProgress.reduce((acc, frac, idx) => {
        const start = idx * CHUNK_SIZE;
        const size = Math.min(CHUNK_SIZE, f.size - start);
        return acc + frac * size;
      }, 0);
      onProgress(doneBytes / f.size);
    };

    const parts = new Array(totalParts);
    let nextIdx = 0;

    const uploadOnePart = async (idx) => {
      const partNumber = idx + 1;
      const start = idx * CHUNK_SIZE;
      const chunk = f.slice(start, Math.min(start + CHUNK_SIZE, f.size));
      let lastErr;
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (signal?.aborted) throw Object.assign(new Error('Cancelled'), { code: 'ERR_CANCELED' });
        try {
          const { uploadUrl } = await post('/videos/multipart/part-url', { fileKey, uploadId, partNumber });
          const res = await putToStorage(
            uploadUrl,
            chunk,
            (r) => { partProgress[idx] = r; updateTotal(); },
            signal,
            f.type,
          );
          const etag = res.headers?.etag || res.headers?.ETag;
          if (!etag) throw new Error('Missing ETag from storage');
          partProgress[idx] = 1;
          updateTotal();
          parts[idx] = { PartNumber: partNumber, ETag: etag };
          return;
        } catch (err) {
          if (err?.code === 'ERR_CANCELED') throw err;
          lastErr = err;
          partProgress[idx] = 0;
          updateTotal();
          if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 1000));
        }
      }
      throw lastErr;
    };

    const workers = Array.from({ length: Math.min(3, totalParts) }, async () => {
      while (nextIdx < totalParts) {
        const idx = nextIdx++;
        await uploadOnePart(idx);
      }
    });
    await Promise.all(workers);
    await post('/videos/multipart/complete', { fileKey, uploadId, parts });
    onSession(null);
    return publicUrl;
  };

  const publish = async () => {
    if (!file || !title.trim()) return;
    setError(''); setBusy(true); setPct(0);
    const ctl = new AbortController(); abort.current = ctl;
    const description = desc.trim() || title.trim();   // the backend requires a description
    let video;
    let step = 'Preparing upload';
    let multipartSession = null;
    try {
      const useMultipart = file.size >= 10 * 1024 * 1024;
      let direct = true; let pv; let pt;
      try {
        setStage('Preparing upload');
        [pv, pt] = await Promise.all([
          useMultipart ? null : presign(file, 'videos'),
          thumb ? presign(thumb, 'thumbnails') : null,
        ]);
      } catch (e) {
        const s = e.response?.status;
        if (s && s < 500) throw e;       // a real "no" from the server (login, bad file type): do not retry another way
        direct = false;                   // storage not configured for direct upload: fall back to the normal upload route
      }

      if (direct) {
        step = 'Uploading thumbnail';
        setStage('Uploading thumbnail');
        if (thumb) await putToStorage(pt.uploadUrl, thumb, () => {}, ctl.signal);
        step = 'Uploading video';
        setStage('Uploading video');
        const videoPublicUrl = useMultipart
          ? await uploadMultipart(file, (r) => setPct(Math.round(r * 94)), ctl.signal, (s) => { multipartSession = s; })
          : (await putToStorage(pv.uploadUrl, file, (r) => setPct(Math.round(r * 94)), ctl.signal), pv.publicUrl);
        step = 'Publishing';
        setStage('Publishing'); setPct(96);
        video = await post('/videos/confirm-upload', {
          title: title.trim(),
          description,
          videoUrl: videoPublicUrl,
          thumbnailUrl: pt?.publicUrl || videoPublicUrl,
          duration,
          isPublished: isPublic,
          isShort,
        });
      } else {
        if (file.size > 100 * 1024 * 1024) throw new Error('This server can only take videos up to 100 MB right now. Try a smaller file.');
        step = 'Fallback server upload';
        setStage('Uploading video');
        const fd = new FormData();
        fd.append('title', title.trim()); fd.append('description', description);
        fd.append('isShort', String(isShort));
        fd.append('videoFile', file); if (thumb) fd.append('thumbnail', thumb);
        const r = await api.post('/videos', fd, { timeout: 0, signal: ctl.signal, onUploadProgress: (e) => e.total && setPct(Math.round((e.loaded / e.total) * 95)) });
        video = r.data.data;
        if (!isPublic) { try { await patch(`/videos/toggle/publish/${video._id}`); } catch { toast.error('Uploaded, but could not make it private. Change it in Studio.'); } }
      }

      setPct(100); setStage('Done');
      ['videos', 'feed', 'studio', 'stats'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.ok('Your video is live');
      nav(video.isShort ? `/shorts?v=${video._id}` : `/watch/${video._id}`);
    } catch (e) {
      if (multipartSession) {
        post('/videos/multipart/abort', multipartSession).catch(() => {});
      }
      setError(e?.code === 'ERR_CANCELED' ? 'Upload cancelled.' : `[${step}] ${errMsg(e, 'Upload failed. Please try again.')}`);
      setBusy(false);
    }
  };

  const cancel = () => abort.current?.abort();

  return (
    <div className="page max-w-3xl">
      <h1 className="mb-1 font-title text-3xl md:text-4xl">Upload a video</h1>
      <p className="mb-6 text-sm text-mute">MP4, MOV, WebM or MKV. Keep this tab open until it finishes.</p>

      {!file ? (
        <button type="button" onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
          className={cx('flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-16 text-center transition-colors', drag ? 'border-beam bg-beam/10' : 'border-line bg-surface hover:border-mute')}>
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-raised text-ink"><UploadCloud size={30} /></span>
          <span className="font-title text-xl">Choose a video</span>
          <span className="text-sm text-mute">or drag it here</span>
          <input ref={input} type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </button>
      ) : (
        <div className="space-y-6">
          <div className="panel flex items-center gap-3 p-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-raised"><FileVideo size={22} /></span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="text-xs text-mute">{(file.size / 1048576).toFixed(1)} MB{duration ? `, ${fmtDur(duration)}` : ''}</p></div>
            {!busy && <button className="icon-btn" onClick={reset} aria-label="Remove file"><X size={19} /></button>}
          </div>

          <Field label="Title"><input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} disabled={busy} /></Field>
          <Field label="Description" hint="Leave empty to reuse the title."><textarea className="field min-h-[110px]" value={desc} onChange={(e) => setDesc(e.target.value)} disabled={busy} /></Field>

          <div>
            <span className="mb-2 block text-sm font-semibold">Thumbnail</span>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="aspect-video w-full overflow-hidden rounded-2xl bg-raised sm:w-64">{thumbUrl && <img src={thumbUrl} alt="Thumbnail preview" className="h-full w-full object-cover" />}</div>
              <div className="min-w-0 flex-1 space-y-3">
                <label className="block text-sm"><span className="mb-1 block text-mute">Pick a moment from the video</span>
                  <input type="range" min="0" max="100" value={frame} disabled={busy} onChange={(e) => setFrame(Number(e.target.value))} onPointerUp={(e) => grab(Number(e.currentTarget.value))} onPointerCancel={(e) => grab(Number(e.currentTarget.value))} onTouchEnd={(e) => grab(Number(e.currentTarget.value))} onKeyUp={(e) => grab(Number(e.currentTarget.value))} className="w-full accent-[rgb(var(--beam))]" />
                </label>
                <label className="btn btn-quiet cursor-pointer"><ImagePlus size={17} />Use my own image<input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={busy} onChange={(e) => { if (e.target.files?.[0]) setThumbnail(e.target.files[0]); }} /></label>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="mb-2 block text-sm font-semibold">Format</span>
              <Segmented value={isShort ? 'short' : 'video'} onChange={(v) => setIsShort(v === 'short')} options={[{ value: 'video', label: 'Video', icon: <Video size={15} /> }, { value: 'short', label: 'Short', icon: <Clapperboard size={15} /> }]} />
              <p className="mt-1.5 text-xs text-mute">Auto-detected for vertical clips up to 2 min.</p>
            </div>
            <div>
              <span className="mb-2 block text-sm font-semibold">Who can watch</span>
              <Segmented value={isPublic ? 'public' : 'private'} onChange={(v) => setPublic(v === 'public')} options={[{ value: 'public', label: 'Public', icon: <Globe size={15} /> }, { value: 'private', label: 'Only me', icon: <Lock size={15} /> }]} />
            </div>
          </div>

          {error && <p role="alert" className="rounded-xl bg-like/10 px-4 py-3 text-sm font-medium text-like">{error}</p>}

          {busy ? (
            <div className="panel p-4">
              <div className="mb-2 flex items-center justify-between text-sm font-semibold"><span className="inline-flex items-center gap-2">{pct < 100 ? <Spinner size={16} /> : <CheckCircle2 size={17} className="text-ok" />}{stage}</span><span className="tabular-nums">{pct}%</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-raised"><div className="bars-run h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, backgroundSize: '200% 100%' }} /></div>
              {pct < 96 && <button className="btn btn-quiet btn-sm mt-3" onClick={cancel}>Cancel upload</button>}
            </div>
          ) : (
            <div className="flex justify-end"><button className="btn btn-primary px-6" onClick={publish} disabled={!title.trim()}><UploadCloud size={18} />Publish</button></div>
          )}
        </div>
      )}
      {!file && error && <p role="alert" className="mt-4 rounded-xl bg-like/10 px-4 py-3 text-sm font-medium text-like">{error}</p>}
    </div>
  );
}
