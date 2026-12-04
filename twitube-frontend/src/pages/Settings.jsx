import { useState } from 'react';
import { api, errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ErrorBox } from '../components/ui';

export default function Settings() {
  const { user, refreshUser } = useAuth();
  const [acct, setAcct] = useState({ fullName: user.fullName || '', email: user.email || '' });
  const [pw, setPw] = useState({ oldPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const run = (fn, ok) => async (e) => {
    e?.preventDefault(); setErr(''); setMsg('');
    try { await fn(e); setMsg(ok); await refreshUser(); } catch (x) { setErr(errMsg(x)); }
  };
  const img = (field, path) => run(async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const fd = new FormData(); fd.append(field, f); await api.patch(path, fd);
  }, 'Image updated.');

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="font-display text-3xl font-extrabold">Account settings</h1>
      <ErrorBox msg={err} />
      {msg && <p className="rounded-xl bg-volt/20 px-4 py-3 text-sm">{msg}</p>}
      <form onSubmit={run(() => api.patch('/users/update-account', acct), 'Profile saved.')} className="card space-y-3">
        <h2 className="font-display text-lg font-bold">Profile</h2>
        <input className="input" value={acct.fullName} onChange={(e) => setAcct({ ...acct, fullName: e.target.value })} placeholder="Full name" />
        <input className="input" type="email" value={acct.email} onChange={(e) => setAcct({ ...acct, email: e.target.value })} placeholder="Email" />
        <button className="btn btn-grad">Save changes</button>
      </form>
      <div className="card space-y-3">
        <h2 className="font-display text-lg font-bold">Images</h2>
        <label className="block text-sm text-mist/70">Avatar<input className="input mt-1" type="file" accept="image/*" onChange={img('avatar', '/users/avatar')} /></label>
        <label className="block text-sm text-mist/70">Cover image<input className="input mt-1" type="file" accept="image/*" onChange={img('coverImage', '/users/cover-image')} /></label>
      </div>
      <form onSubmit={run(async () => { await api.post('/users/change-password', pw); setPw({ oldPassword: '', newPassword: '' }); }, 'Password changed.')} className="card space-y-3">
        <h2 className="font-display text-lg font-bold">Password</h2>
        <input className="input" type="password" placeholder="Current password" value={pw.oldPassword} onChange={(e) => setPw({ ...pw, oldPassword: e.target.value })} required />
        <input className="input" type="password" placeholder="New password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required />
        <button className="btn btn-grad">Change password</button>
      </form>
    </div>
  );
}
