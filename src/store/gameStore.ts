import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { Character, MapScenario, Room } from '@/types';

interface UIState {
  view: 'home' | 'room' | 'editor' | 'settings';
  setView: (v: UIState['view']) => void;
  panelOpen: 'dice' | 'chat' | 'characters' | 'master' | null;
  setPanelOpen: (p: UIState['panelOpen'] | null) => void;
  togglePanel: (p: UIState['panelOpen']) => void;
  quality: 'low' | 'medium' | 'high';
  setQuality: (q: UIState['quality']) => void;
  room: Room | null;
  setRoom: (r: Room | null) => void;
  map: MapScenario | null;
  setMap: (m: MapScenario | null) => void;
  character: Character | null;
  setCharacter: (c: Character | null) => void;
  isMaster: boolean;
  setIsMaster: (v: boolean) => void;
  masterEditing: boolean;
  setMasterEditing: (v: boolean) => void;
  toast: { message: string; type: 'info' | 'success' | 'error' } | null;
  setToast: (t: UIState['toast']) => void;
}

export const useStore = create<UIState>()(
  devtools(
    (set) => ({
      view: 'home',
      setView: (v) => set({ view: v }),

      panelOpen: null,
      setPanelOpen: (p) => set({ panelOpen: p }),
      togglePanel: (p) => set((s) => ({ panelOpen: s.panelOpen === p ? null : p })),

      quality: (localStorage.getItem('forja.quality') as UIState['quality']) || 'medium',
      setQuality: (q) => {
        localStorage.setItem('forja.quality', q);
        set({ quality: q });
      },

      room: null,
      setRoom: (r) => set({ room: r }),

      map: null,
      setMap: (m) => set({ map: m }),

      character: null,
      setCharacter: (c) => set({ character: c }),

      isMaster: false,
      setIsMaster: (v) => set({ isMaster: v }),

      masterEditing: false,
      setMasterEditing: (v) => set({ masterEditing: v }),

      toast: null,
      setToast: (t) => set({ toast: t }),
    })
  )
);
