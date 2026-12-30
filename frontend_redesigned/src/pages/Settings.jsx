import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Keyboard, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import InstallPrompt from '../components/InstallPrompt';
import { Avatar, Field, Segmented, Spinner, Switch } from '../components/ui';
import { api, errMsg, patch, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { useToast } from '../lib/toast';
import { useUI } from '../lib/uictx';
import { prefs } from '../lib/storage';
import { useTitle } from '../lib/hooks';

function Section({ title, text, children }) {
  return (
    <section className="panel p-5">
      <h2 className="font-title text-xl">{title}</h2>
      {text && <p className="mt-0.5 text-sm text-mute">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function Settings() {
  useTitle('Settings');
  const { user, refreshUser, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const ui = useUI();
  const { mode, setMode } = useTheme();
  const [name, setName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email);
  const [saving, setSaving] = useState(false);
  const [imgBusy, setImgBusy] = useState('');
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [autoplay, setAutoplay] = useState(prefs.autoplayNext);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try { await patch('/users/update-account', { fullName: name.trim(), email: email.trim().toLowerCase() }); await refreshUser(); toast.ok('Profile saved'); }
    catch (err) { toast.error(errMsg(err)); } finally { setSaving(false); }
  };

  const upload = async (kind, file) => {
    if (!file) return;
    setImgBusy(kind);
    try {
      const fd = new FormData(); fd.append(kind, file);
      await api.patch(kind === 'avatar' ? '/users/avatar' : '/users/cover-image', fd, { timeout: 120000 });
      await refreshUser(); toast.ok(kind === 'avatar' ? 'Profile photo updated' : 'Cover image updated');
    } catch (err) { toast.error(errMsg(err)); } finally { setImgBusy(''); }
  };

  const changePw = async (e) => {
    e.preventDefault();
    if (next.length < 8) { toast.error('Use at least 8 characters.'); return; }
    setPwBusy(true);
    try { await post('/users/change-password', { oldPassword: cur, newPassword: next }); toast.ok('Password changed'); setCur(''); setNext(''); }
    catch (err) { toast.error(errMsg(err)); } finally { setPwBusy(false); }
  };

  return (
    <div className="page max-w-2xl space-y-5">
      <h1 className="font-title text-3xl md:text-4xl">Settings</h1>

      <Section title="Profile">
        <div className="mb-5 overflow-hidden rounded-2xl bg-raised">
          <div className="relative h-28 sm:h-36">
            {user.coverImage ? <img src={user.coverImage} alt="" className="h-full w-full object-cover" /> : <div className="bars h-full opacity-70" />}
            <label className="btn btn-sm absolute right-2 top-2 cursor-pointer bg-black/55 text-white hover:bg-black/70">
              {imgBusy === 'coverImage' ? <Spinner size={15} /> : <Camera size={15} />}Cover
              <input type="file" accept="image/*" hidden onChange={(e) => upload('coverImage', e.target.files?.[0])} />
            </label>
          </div>
        </div>
        <div className="mb-5 flex items-center gap-4">
          <div className="relative">
            <Avatar src={user.avatar} name={user.fullName} size={72} />
            <label className="absolute -bottom-1 -right-1 grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-ink text-bg shadow">
              {imgBusy === 'avatar' ? <Spinner size={14} /> : <Camera size={15} />}
              <input type="file" accept="image/*" hidden onChange={(e) => upload('avatar', e.target.files?.[0])} aria-label="Change profile photo" />
            </label>
          </div>
          <div><p className="font-bold">@{user.username}</p><p className="text-xs text-mute">Usernames cannot be changed.</p></div>
        </div>
        <form onSubmit={saveProfile} className="space-y-4">
          <Field label="Full name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          <Field label="Email"><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <button className="btn btn-primary" disabled={saving || (name.trim() === user.fullName && email.trim().toLowerCase() === user.email)}>{saving ? <Spinner size={16} /> : 'Save profile'}</button>
        </form>
      </Section>

      <Section title="Appearance">
        <Segmented value={mode} onChange={setMode} options={[
          { value: 'system', label: 'Auto', icon: <Monitor size={15} /> }, { value: 'light', label: 'Light', icon: <Sun size={15} /> }, { value: 'dark', label: 'Dark', icon: <Moon size={15} /> },
        ]} />
      </Section>

      <Section title="Playback">
        <div className="flex items-center justify-between gap-4">
          <div><p className="font-semibold">Autoplay next video</p><p className="text-sm text-mute">Starts the next video after a 5 second countdown.</p></div>
          <Switch checked={autoplay} onChange={(v) => { prefs.autoplayNext = v; setAutoplay(v); }} label="Autoplay next video" />
        </div>
        <button className="btn btn-quiet mt-4 hidden md:inline-flex" onClick={ui.openHelp}><Keyboard size={17} />Keyboard shortcuts</button>
      </Section>

      <InstallPrompt inline />

      <Section title="Password">
        <form onSubmit={changePw} className="space-y-4">
          <Field label="Current password"><input className="field" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></Field>
          <Field label="New password" hint="At least 6 characters. 8 or more is better."><input className="field" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={6} /></Field>
          <button className="btn btn-primary" disabled={pwBusy || !cur || !next}>{pwBusy ? <Spinner size={16} /> : 'Change password'}</button>
        </form>
      </Section>

      <button className="btn btn-quiet w-full text-like" onClick={async () => { await logout(); nav('/'); }}><LogOut size={17} />Sign out</button>
    </div>
  );
}
