import { create } from 'zustand';
import type { TimeLog, TimerStatus } from '../types/task';

interface TimerStore {
  activeTimeLog: TimeLog | null;
  elapsedSeconds: number;   // net seconds (wall clock - paused)
  isRunning: boolean;
  isPaused: boolean;
  status: TimerStatus | null;
  lastHeartbeat: number;    // unix ms — used to detect idle
  setActiveTimeLog: (tl: TimeLog | null) => void;
  setElapsedSeconds: (s: number) => void;
  setStatus: (s: TimerStatus) => void;
  incrementElapsed: () => void;
  touchHeartbeat: () => void;
  reset: () => void;
}

export const useTimerStore = create<TimerStore>((set) => ({
  activeTimeLog: null,
  elapsedSeconds: 0,
  isRunning: false,
  isPaused: false,
  status: null,
  lastHeartbeat: 0,

  setActiveTimeLog: (tl) =>
    set({
      activeTimeLog: tl,
      isRunning: !!tl && tl.status !== 'paused',
      isPaused: !!tl && tl.status === 'paused',
      status: tl?.status ?? (tl?.is_active ? 'running' : null),
    }),

  setElapsedSeconds: (s) => set({ elapsedSeconds: s }),

  setStatus: (s) =>
    set({ status: s, isRunning: s === 'running', isPaused: s === 'paused' }),

  incrementElapsed: () =>
    set((state) => ({ elapsedSeconds: state.elapsedSeconds + 1 })),

  touchHeartbeat: () => set({ lastHeartbeat: Date.now() }),

  reset: () =>
    set({
      activeTimeLog: null,
      elapsedSeconds: 0,
      isRunning: false,
      isPaused: false,
      status: null,
      lastHeartbeat: 0,
    }),
}));
