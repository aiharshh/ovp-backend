import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, MailCheck } from 'lucide-react';
import { Field, Logo, Spinner, Wordmark } from '../components/ui';
import { errMsg, post } from '../lib/api';
import { useToast } from '../lib/toast';
import { useTitle } from '../lib/hooks';

export default function ResetPassword({ mode }) {
  const isForgot = mode === 'forgot';
  useTitle(isForgot ? 'Forgot password' : 'Reset password');
  const [sp] = useSearchParams();
  const token = sp.get('token') || '';
  const nav = useNavigate();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

  const submitForgot = async (e) => {
    e.preventDefault();
    setErr('');
    if (!email.trim()) { setErr('Please enter your email address.'); return; }
    setBusy(true);
    try {
      await post('/users/forgot-password', { email: email.trim().toLowerCase() });
      setSent(true);
    } catch (e2) {
      setErr(errMsg(e2));
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (e) => {
    e.preventDefault();
    setErr('');
    if (!token) { setErr('Missing reset token. Please use the link from your email.'); return; }
    if (pw.length < 8) { setErr('Password needs at least 8 characters.'); return; }
    if (pw !== confirm) { setErr('Passwords do not match.'); return; }
    setBusy(true);
    try {
      await post('/users/reset-password', { token, newPassword: pw });
      toast.ok('Password reset. You can sign in now.');
      nav('/login', { replace: true });
    } catch (e2) {
      setErr(errMsg(e2));
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(2.5rem+env(safe-area-inset-top))]">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 inline-flex items-center gap-2.5"><Logo size={34} /><Wordmark /></Link>

        {isForgot ? (
          sent ? (
            <div className="panel space-y-4 p-6 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ok/15 text-ok"><MailCheck size={24} /></span>
              <h1 className="font-title text-2xl">Check your email</h1>
              <p className="text-sm text-mute">If an account exists for <strong className="text-ink">{email.trim()}</strong>, we sent a password reset link (valid for 15 minutes).</p>
              <Link to="/login" className="btn btn-primary w-full">Back to sign in</Link>
            </div>
          ) : (
            <>
              <h1 className="font-title text-4xl">Forgot password</h1>
              <p className="mb-7 mt-1.5 text-sm text-mute">Enter your email and we will send you a reset link.</p>
              <form onSubmit={submitForgot} className="space-y-4" noValidate>
                <Field label="Email"><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus /></Field>
                {err && <p role="alert" className="rounded-xl bg-like/10 px-4 py-3 text-sm font-medium text-like">{err}</p>}
                <button className="btn btn-primary w-full min-h-[48px] text-base" disabled={busy}>{busy ? <Spinner /> : 'Send reset link'}</button>
              </form>
            </>
          )
        ) : (
          <>
            <h1 className="font-title text-4xl">Set new password</h1>
            <p className="mb-7 mt-1.5 text-sm text-mute">Choose a strong password (at least 8 characters).</p>
            <form onSubmit={submitReset} className="space-y-4" noValidate>
              <Field label="New password">
                <div className="relative">
                  <input className="field pr-12" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required autoFocus />
                  <button type="button" className="icon-btn absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
              </Field>
              <Field label="Confirm password">
                <input className="field" type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
              </Field>
              {err && <p role="alert" className="rounded-xl bg-like/10 px-4 py-3 text-sm font-medium text-like">{err}</p>}
              <button className="btn btn-primary w-full min-h-[48px] text-base" disabled={busy}>{busy ? <Spinner /> : 'Reset password'}</button>
            </form>
          </>
        )}

        <p className="mt-6 text-center text-sm text-mute">
          Remembered it? <Link to="/login" className="font-bold text-ink underline underline-offset-4">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
