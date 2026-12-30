import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Camera, Eye, EyeOff } from 'lucide-react';
import { Avatar, Field, Logo, Spinner, Wordmark } from '../components/ui';
import { errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { useTitle } from '../lib/hooks';
import { GoogleLogin } from '@react-oauth/google';

export default function Auth({ mode }) {
  const isLogin = mode === 'login';
  useTitle(isLogin ? 'Sign in' : 'Create account');
  const { login, googleLogin, register } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const from = loc.state?.from || '/';
  const [f, setF] = useState({ fullName: '', username: '', email: '', identifier: '', password: '' });
  const [avatar, setAvatar] = useState(null);
  const [avatarUrl, setAvatarUrl] = useState(null);
  useEffect(() => {
    if (!avatar) { setAvatarUrl(null); return undefined; }
    const u = URL.createObjectURL(avatar);
    setAvatarUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [avatar]);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const inAppBrowser = typeof navigator !== 'undefined' && /LinkedInApp|FBAN|FBAV|Instagram|Line\/|Twitter/i.test(navigator.userAgent);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!isLogin) {
      if (!/^[a-z0-9_.]{3,20}$/i.test(f.username.trim())) { setErr('Username: 3 to 20 letters, numbers, dots or underscores.'); return; }
      if (f.password.length < 8) { setErr('Password needs at least 8 characters.'); return; }
    }
    setBusy(true);
    try {
      if (isLogin) await login(f.identifier, f.password);
      else await register({ ...f, avatar });
      toast.ok(isLogin ? 'Welcome back' : 'Welcome to TwiTube');
      nav(from, { replace: true });
    } catch (e2) { setErr(errMsg(e2)); setBusy(false); }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink p-12 text-bg lg:flex lg:flex-col lg:justify-between">
        <div className="bars absolute inset-x-0 top-0 h-[30%]" aria-hidden="true" />
        <div className="relative mt-[30%]">
          <h2 className="font-title text-6xl leading-[0.95]" style={{ fontStretch: '80%' }}>Watch it.<br />Post it.<br />Come back for more.</h2>
          <p className="mt-6 max-w-sm text-lg opacity-70">Videos, quick posts and the creators you follow, together in one place.</p>
        </div>
        <p className="relative text-sm opacity-60">TwiTube</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(2.5rem+env(safe-area-inset-top))]">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 inline-flex items-center gap-2.5"><Logo size={34} /><Wordmark /></Link>
          <h1 className="font-title text-4xl">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
          <p className="mb-7 mt-1.5 text-sm text-mute">{isLogin ? 'Sign in to like, comment and follow.' : 'It is free and takes under a minute.'}</p>

          {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
            <>
              {inAppBrowser && (
                <p className="mb-3 rounded-xl border border-warn/40 bg-warn/10 px-3.5 py-2.5 text-xs leading-relaxed text-ink">
                  Opening in an in-app browser? Tap <strong>•••</strong> → <strong>Open in browser</strong> for 1-click Google Sign-In, or use email below.
                </p>
              )}
              <div className="mb-5 flex justify-center">
                <GoogleLogin
                  onSuccess={async (res) => {
                    setErr('');
                    setBusy(true);
                    try {
                      await googleLogin(res.credential);
                      toast.ok('Welcome to TwiTube');
                      nav(from, { replace: true });
                    } catch (e2) {
                      setErr(errMsg(e2));
                      setBusy(false);
                    }
                  }}
                  onError={() => setErr('Google sign-in failed. Please try again.')}
                  text={isLogin ? 'continue_with' : 'signup_with'}
                  shape="pill"
                  size="large"
                  width={typeof window !== 'undefined' ? String(Math.min(384, Math.max(260, window.innerWidth - 48))) : '320'}
                />
              </div>
              <div className="relative my-5 flex items-center">
                <div className="flex-grow border-t border-line" />
                <span className="mx-3 text-xs uppercase tracking-wider text-mute">or</span>
                <div className="flex-grow border-t border-line" />
              </div>
            </>
          )}

          <form onSubmit={submit} className="space-y-4" noValidate>
            {!isLogin && (
              <>
                <div className="flex items-center gap-4">
                  <label className="relative cursor-pointer">
                    <Avatar src={avatarUrl} name={f.fullName || '?'} size={64} />
                    <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-ink text-bg"><Camera size={14} /></span>
                    <input type="file" accept="image/*" hidden onChange={(e) => setAvatar(e.target.files?.[0] || null)} aria-label="Profile photo" />
                  </label>
                  <p className="text-sm text-mute">Add a profile photo. You can change it later.</p>
                </div>
                <Field label="Full name"><input className="field" value={f.fullName} onChange={set('fullName')} autoComplete="name" required /></Field>
                <Field label="Username"><input className="field" value={f.username} onChange={set('username')} autoComplete="username" autoCapitalize="none" required /></Field>
                <Field label="Email"><input className="field" type="email" value={f.email} onChange={set('email')} autoComplete="email" required /></Field>
              </>
            )}
            {isLogin && <Field label="Email or username"><input className="field" value={f.identifier} onChange={set('identifier')} autoComplete="username" autoCapitalize="none" required autoFocus /></Field>}
            <Field label="Password">
              <div className="relative">
                <input className="field pr-12" type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} autoComplete={isLogin ? 'current-password' : 'new-password'} required />
                <button type="button" className="icon-btn absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
              {isLogin && (
                <div className="mt-1.5 text-right">
                  <Link to="/forgot-password" className="text-xs font-semibold text-mute hover:text-ink">Forgot password?</Link>
                </div>
              )}
            </Field>

            {err && <p role="alert" className="rounded-xl bg-like/10 px-4 py-3 text-sm font-medium text-like">{err}</p>}
            <button className="btn btn-primary w-full min-h-[48px] text-base" disabled={busy}>{busy ? <Spinner /> : isLogin ? 'Sign in' : 'Create account'}</button>
          </form>

          <p className="mt-6 text-center text-sm text-mute">
            {isLogin ? 'New here? ' : 'Already have an account? '}
            <Link to={isLogin ? '/register' : '/login'} state={loc.state} className="font-bold text-ink underline underline-offset-4">{isLogin ? 'Create an account' : 'Sign in'}</Link>
          </p>
          <p className="mt-3 text-center text-sm"><Link to="/" className="text-mute hover:text-ink">Continue as guest</Link></p>
        </div>
      </main>
    </div>
  );
}
