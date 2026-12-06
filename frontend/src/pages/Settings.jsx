import { useState } from 'react';
import { Camera } from 'lucide-react';
import { send, errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Avatar, Field } from '../components/ui';

export default function Settings() {
  const { user, refreshUser, logout } = useAuth();
  const toast = useToast();
  const [acct, setAcct] = useState({ fullName: user.fullName || '', email: user.email || '' });
  const [pw, setPw] = useState({ oldPassword: '', newPassword: '' });

  const run = (fn, ok) => async (e) => {
    e?.preventDefault?.();
    try { await fn(e); await refreshUser(); toast(ok); } catch (x) { toast(errMsg(x), 'err'); }
  };
  const img = (field, path) => run(async (e) => { const f = e.target.files[0]; if (!f) throw new Error('No file'); const fd = new FormData(); fd.append(field, f); await send('patch', path, fd); }, 'Image updated');

  return (
    <div className="mx-auto max-w-xl space-y-6 p-4 md:p-8">
      <h1 className="font-display text-3xl font-extrabold">Settings</h1>
      <div className="card overflow-hidden">
        <div className="relative h-32 bg-brand">{user.coverImage && <img src={user.coverImage} alt="" className="h-full w-full object-cover" />}
          <label className="btn btn-sm absolute right-3 top-3 cursor-pointer bg-ink/60 text-white backdrop-blur"><Camera size={14} />Cover<input type="file" accept="image/*" className="sr-only" onChange={img('coverImage', '/users/cover-image')} /></label></div>
        <div className="relative px-5 pb-5"><div className="relative -mt-10 w-fit"><Avatar src={user.avatar} name={user.fullName} size={80} className="ring-4 ring-surface" />
          <label className="absolute -bottom-1 -right-1 grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-ink text-paper"><Camera size={14} /><input type="file" accept="image/*" className="sr-only" onChange={img('avatar', '/users/avatar')} /></label></div>
          <p className="mt-2 font-display text-xl font-bold">{user.fullName}</p><p className="text-sm text-mute">@{user.username}</p></div>
      </div>
      <form onSubmit={run(() => send('patch', '/users/update-account', acct), 'Profile saved')} className="card space-y-4 p-5">
        <h2 className="font-display text-lg font-bold">Profile</h2>
        <Field label="Full name"><input className="input" value={acct.fullName} onChange={(e) => setAcct({ ...acct, fullName: e.target.value })} required /></Field>
        <Field label="Email"><input className="input" type="email" value={acct.email} onChange={(e) => setAcct({ ...acct, email: e.target.value })} required /></Field>
        <button className="btn btn-brand">Save changes</button>
      </form>
      <form onSubmit={run(async () => { await send('post', '/users/change-password', pw); setPw({ oldPassword: '', newPassword: '' }); }, 'Password changed')} className="card space-y-4 p-5">
        <h2 className="font-display text-lg font-bold">Password</h2>
        <Field label="Current password"><input className="input" type="password" value={pw.oldPassword} onChange={(e) => setPw({ ...pw, oldPassword: e.target.value })} required autoComplete="current-password" /></Field>
        <Field label="New password"><input className="input" type="password" minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required autoComplete="new-password" /></Field>
        <button className="btn btn-soft">Change password</button>
      </form>
      <button onClick={logout} className="btn btn-soft w-full !text-flare">Log out</button>
    </div>
  );
}
