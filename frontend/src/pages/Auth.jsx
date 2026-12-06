import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, ImagePlus } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { errMsg } from '../lib/api';
import { ErrorNote, Field } from '../components/ui';
const Scene3D = lazy(() => import('../components/Scene3D'));

export default function Auth({ mode }) {
  const reg = mode === 'register';
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ fullName: '', email: '', username: '', password: '', identifier: '' });
  const [avatar, setAvatar] = useState(null);
  const [cover, setCover] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (reg) {
      if (!avatar) return setErr('Pick an avatar image to continue.');
      if (f.password.length < 8) return setErr('Use a password with at least 8 characters.');
    }
    setBusy(true);
    try {
      if (reg) {
        const fd = new FormData();
        ['fullName', 'email', 'username', 'password'].forEach((k) => fd.append(k, f[k].trim ? f[k].trim() : f[k]));
        fd.append('avatar', avatar); if (cover) fd.append('coverImage', cover);
        await register(fd);
        await login(f.email, f.password);
      } else await login(f.identifier, f.password);
      nav('/');
    } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-full lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#150b36] via-[#2f1a85] to-[#8a1fa6] text-white lg:block">
        <Suspense fallback={null}><Scene3D className="absolute inset-0" /></Suspense>
        <div className="pointer-events-none relative z-10 flex h-full flex-col justify-between p-12">
          <span className="flex items-center gap-3 font-display text-2xl font-extrabold"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/15 backdrop-blur"><Play size={20} className="ml-0.5 fill-current" /></span>TwiTube</span>
          <div>
            <h2 className="max-w-md font-display text-5xl font-extrabold leading-[1.02]">Watch long. Post fast. Same place.</h2>
            <p className="mt-4 max-w-sm text-white/75">Videos, community posts and the people behind them, in one app that feels like a hangout.</p>
          </div>
        </div>
      </section>
      <section className="grid place-items-center overflow-y-auto p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <Link to="/" className="mb-2 flex items-center gap-2 font-display text-xl font-extrabold lg:hidden"><span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white"><Play size={16} className="ml-0.5 fill-current" /></span>TwiTube</Link>
          <h1 className="font-display text-3xl font-extrabold">{reg ? 'Create your channel' : 'Welcome back'}</h1>
          <p className="-mt-2 text-mute">{reg ? 'It takes a minute.' : 'Log in with your email or username.'}</p>
          <ErrorNote msg={err} />
          {reg ? (
            <>
              <input className="input" placeholder="Full name" value={f.fullName} onChange={set('fullName')} required />
              <input className="input" type="email" placeholder="Email" value={f.email} onChange={set('email')} required autoComplete="email" />
              <input className="input" placeholder="Username" value={f.username} onChange={set('username')} required autoComplete="username" />
              <input className="input" type="password" placeholder="Password (8+ characters)" value={f.password} onChange={set('password')} required autoComplete="new-password" />
              <div className="grid grid-cols-2 gap-3">
                {[['Avatar', avatar, setAvatar, true], ['Cover (optional)', cover, setCover, false]].map(([label, file, setFile, round]) => (
                  <label key={label} className="card flex cursor-pointer flex-col items-center gap-2 border-dashed p-4 text-center text-xs font-semibold text-mute hover:border-orchid">
                    {file ? <img src={URL.createObjectURL(file)} alt="" className={`h-16 w-16 object-cover ${round ? 'rounded-full' : 'rounded-xl'}`} /> : <ImagePlus size={24} className="text-orchid" />}
                    {label}
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files[0] || null)} />
                  </label>
                ))}
              </div>
            </>
          ) : (
            <>
              <input className="input" placeholder="Email or username" value={f.identifier} onChange={set('identifier')} required autoComplete="username" />
              <input className="input" type="password" placeholder="Password" value={f.password} onChange={set('password')} required autoComplete="current-password" />
            </>
          )}
          <button className="btn btn-brand w-full !py-3" disabled={busy}>{busy ? 'One moment…' : reg ? 'Create account' : 'Log in'}</button>
          <p className="text-center text-sm text-mute">{reg ? 'Already here?' : 'New to TwiTube?'} <Link className="font-bold text-orchid" to={reg ? '/login' : '/register'}>{reg ? 'Log in' : 'Create an account'}</Link></p>
          <p className="text-center text-xs text-mute"><Link to="/" className="hover:underline">Keep browsing as a guest</Link></p>
        </form>
      </section>
    </div>
  );
}
