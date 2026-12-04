import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { errMsg } from '../lib/api';
import { ErrorBox } from '../components/ui';

const Shell = ({ title, sub, children }) => (
  <div className="grid min-h-screen place-items-center px-4">
    <div className="w-full max-w-md">
      <Link to="/" className="bg-grad-main bg-clip-text font-display text-4xl font-extrabold text-transparent">TwiTube</Link>
      <h1 className="mt-6 font-display text-3xl font-bold">{title}</h1>
      <p className="mb-6 mt-1 text-mist/60">{sub}</p>
      <div className="card">{children}</div>
    </div>
  </div>
);

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await login(id, pw); nav('/'); } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };

  return (
    <Shell title="Welcome back" sub="Log in with your email or username.">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox msg={err} />
        <input className="input" placeholder="Email or username" value={id} onChange={(e) => setId(e.target.value)} required autoComplete="username" />
        <input className="input" type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} required autoComplete="current-password" />
        <button className="btn btn-grad w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="text-center text-sm text-mist/60">New here? <Link className="font-semibold text-flare" to="/register">Create an account</Link></p>
      </form>
    </Shell>
  );
}

export function Register() {
  const { register, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ fullName: '', email: '', username: '', password: '' });
  const [avatar, setAvatar] = useState(null);
  const [cover, setCover] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!avatar) return setErr('Choose an avatar image to continue.');
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(f).forEach(([k, v]) => fd.append(k, v));
      fd.append('avatar', avatar);
      if (cover) fd.append('coverImage', cover);
      await register(fd);
      await login(f.email, f.password);
      nav('/');
    } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };

  return (
    <Shell title="Create your channel" sub="Upload videos and post to your community.">
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox msg={err} />
        <input className="input" placeholder="Full name" value={f.fullName} onChange={set('fullName')} required />
        <input className="input" type="email" placeholder="Email" value={f.email} onChange={set('email')} required />
        <input className="input" placeholder="Username" value={f.username} onChange={set('username')} required />
        <input className="input" type="password" placeholder="Password" value={f.password} onChange={set('password')} required />
        <label className="block text-sm text-mist/70">Avatar (required)
          <input className="input mt-1" type="file" accept="image/*" onChange={(e) => setAvatar(e.target.files[0])} />
        </label>
        <label className="block text-sm text-mist/70">Cover image (optional)
          <input className="input mt-1" type="file" accept="image/*" onChange={(e) => setCover(e.target.files[0])} />
        </label>
        <button className="btn btn-grad w-full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <p className="text-center text-sm text-mist/60">Have an account? <Link className="font-semibold text-flare" to="/login">Log in</Link></p>
      </form>
    </Shell>
  );
}
