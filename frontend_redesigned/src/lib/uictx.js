import { createContext, useContext } from 'react';

// App-wide "open this sheet" actions (search, save-to-playlist, composer, shortcuts help).
export const UICtx = createContext(null);
export const useUI = () => useContext(UICtx);
