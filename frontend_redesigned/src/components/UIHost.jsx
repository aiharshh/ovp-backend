import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PenLine, Upload } from 'lucide-react';
import { UICtx } from '../lib/uictx';
import { useGate } from '../lib/gate';
import GlobalShortcuts from '../lib/shortcuts';
import SearchOverlay from './SearchOverlay';
import SaveToPlaylist from './SaveToPlaylist';
import PostComposer from './PostComposer';
import ShortcutsHelp from './ShortcutsHelp';
import { Sheet } from './ui';

/* Owns every app-wide sheet so any page can open them with useUI().openSearch() etc. */
export default function UIHost({ children }) {
  const gate = useGate();
  const [search, setSearch] = useState(false);
  const [save, setSave] = useState(null);
  const [composer, setComposer] = useState(false);
  const [create, setCreate] = useState(false);
  const [help, setHelp] = useState(false);

  const api = useMemo(() => ({
    openSearch: () => setSearch(true),
    openSave: (video) => setSave(video),
    openComposer: () => { if (gate('write posts')) setComposer(true); },
    openCreate: () => { if (gate('create')) setCreate(true); },
    openHelp: () => setHelp(true),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [gate]);

  return (
    <UICtx.Provider value={api}>
      <GlobalShortcuts />
      {children}
      <SearchOverlay open={search} onClose={() => setSearch(false)} />
      <SaveToPlaylist open={!!save} video={save} onClose={() => setSave(null)} />
      <PostComposer open={composer} onClose={() => setComposer(false)} />
      <ShortcutsHelp open={help} onClose={() => setHelp(false)} />
      <Sheet open={create} onClose={() => setCreate(false)} title="Create">
        <div className="grid gap-3 pb-2">
          <Link to="/upload" onClick={() => setCreate(false)} className="panel flex items-center gap-4 p-4 hover:bg-raised">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-beam text-on-beam"><Upload size={22} /></span>
            <span><span className="block font-bold">Upload a video</span><span className="text-sm text-mute">Share a video from your phone or computer</span></span>
          </Link>
          <button onClick={() => { setCreate(false); setComposer(true); }} className="panel flex items-center gap-4 p-4 text-left hover:bg-raised">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-like text-white"><PenLine size={22} /></span>
            <span><span className="block font-bold">Write a post</span><span className="text-sm text-mute">Say something to your followers</span></span>
          </button>
        </div>
      </Sheet>
    </UICtx.Provider>
  );
}
