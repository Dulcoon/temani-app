import { create } from 'zustand';

type InitialAction = 'mic' | 'upload' | 'paste' | 'link' | null;

interface AssistantState {
  isOpen: boolean;
  side: 'left' | 'right';
  status: 'idle' | 'listening' | 'thinking' | 'speaking';
  initialAction: InitialAction;
  openAssistant: () => void;
  closeAssistant: () => void;
  toggleAssistant: () => void;
  setStatus: (status: 'idle' | 'listening' | 'thinking' | 'speaking') => void;
  setSide: (side: 'left' | 'right') => void;
  setInitialAction: (action: InitialAction) => void;
  clearInitialAction: () => void;
}

export const useAssistantStore = create<AssistantState>((set) => ({
  isOpen: false,
  side: 'right',
  status: 'idle',
  initialAction: null,
  openAssistant: () => set({ isOpen: true }),
  closeAssistant: () => set({ isOpen: false }),
  toggleAssistant: () => set((state) => ({ isOpen: !state.isOpen })),
  setStatus: (status) => set({ status }),
  setSide: (side) => set({ side }),
  setInitialAction: (initialAction) => set({ initialAction }),
  clearInitialAction: () => set({ initialAction: null }),
}));
