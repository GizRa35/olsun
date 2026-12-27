import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { Board, Goal, Item, PhotoItem } from './types';

export type Achievement = { id: string; title: string; src: string; at: number; boardName: string; steps: number; why: string };
export type PersistedState = {
  boards: Board[];
  activeBoard: string | null;
  achievements: Achievement[];
  focus: { date: string; itemId: string } | null; // bugünün odak hedefi
  days: string[]; // adım atılan günler (YYYY-AA-GG)
  notif: { on: boolean; from: number; to: number; perDay: number };
  music: string;
  developEffect: boolean;
  rewardUntil: number;
  purchasedCache: boolean;
  onboarded: boolean;
  askedReview: boolean;
};

const DEFAULTS: PersistedState = {
  boards: [],
  activeBoard: null,
  achievements: [],
  focus: null,
  days: [],
  notif: { on: false, from: 10, to: 21, perDay: 1 },
  music: 'sabah',
  developEffect: true,
  rewardUntil: 0,
  purchasedCache: false,
  onboarded: false,
  askedReview: false,
};

const KEY = 'olsun-state-v1';
let state: PersistedState = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

export async function loadState() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) state = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    state = DEFAULTS;
  }
  loaded = true;
  listeners.forEach((l) => l());
}
export const getState = () => state;
export function setState(patch: Partial<PersistedState> | ((s: PersistedState) => Partial<PersistedState>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((l) => l());
  if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
}
export function onChange(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
export function useStore<T>(selector: (s: PersistedState) => T): T {
  return useSyncExternalStore(onChange, () => selector(state), () => selector(state));
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// --- Pano işlemleri ---
export function saveBoard(b: Board) {
  setState((s) => ({
    boards: s.boards.some((x) => x.id === b.id) ? s.boards.map((x) => (x.id === b.id ? { ...b, updatedAt: Date.now() } : x)) : [...s.boards, b],
    activeBoard: b.id,
  }));
}
export function deleteBoard(id: string) {
  setState((s) => {
    const boards = s.boards.filter((b) => b.id !== id);
    return { boards, activeBoard: s.activeBoard === id ? (boards[0]?.id ?? null) : s.activeBoard };
  });
}
export function patchPhoto(boardId: string, itemId: string, fn: (p: PhotoItem) => PhotoItem) {
  setState((s) => ({
    boards: s.boards.map((b) =>
      b.id !== boardId ? b : { ...b, updatedAt: Date.now(), items: b.items.map((i): Item => (i.id === itemId && i.type === 'photo' ? fn(i) : i)) },
    ),
  }));
}
export const patchGoal = (boardId: string, itemId: string, patch: Partial<Goal>) =>
  patchPhoto(boardId, itemId, (p) => ({ ...p, goal: { title: '', why: '', steps: [], affirmation: '', ...p.goal, ...patch } }));

export function markToday() {
  const k = dayKey();
  if (!state.days.includes(k)) setState((s) => ({ days: [...s.days, k].slice(-400) }));
}

/** Hedef ilerlemesi 0..1; adımı olmayan hedef tam renktir */
export function progressOf(p: PhotoItem): number {
  const g = p.goal;
  if (!g || g.achievedAt || !g.steps.length) return 1;
  return g.steps.filter((x) => x.done).length / g.steps.length;
}
export type GoalRef = { board: Board; item: PhotoItem; goal: Goal };
export function openGoals(boards: Board[]): GoalRef[] {
  return boards.flatMap((board) =>
    board.items.flatMap((item) => (item.type === 'photo' && item.goal && item.goal.title && !item.goal.achievedAt ? [{ board, item, goal: item.goal }] : [])),
  );
}
/** Widget ve hatırlatmalar için: hedef kartı varsa onlar, yoksa panolardaki fotoğraflar (başlık: yazısı ya da pano adı) */
export function dreams(boards: Board[]): GoalRef[] {
  const goals = openGoals(boards);
  if (goals.length) return goals;
  return boards.flatMap((board) =>
    board.items.flatMap((item) =>
      item.type === 'photo'
        ? [{ board, item, goal: { title: item.caption?.trim() || board.name || 'Olsun', why: '', steps: [], affirmation: '', photoOnly: true } as Goal & { photoOnly?: boolean } }]
        : [],
    ),
  );
}
/** Bugünün hayali: hedef kartı varsa günün hedefi, yoksa güne göre dönüşümlü bir pano fotoğrafı */
export function todaysDream(s: PersistedState): GoalRef | null {
  const g = todaysGoal(s);
  if (g) return g;
  const list = dreams(s.boards);
  if (!list.length) return null;
  return list[Math.floor(new Date().setHours(12) / 86400000) % list.length];
}
/** Bugünün odak hedefi: kullanıcı seçtiyse o, yoksa güne göre dönüşümlü */
export function todaysGoal(s: PersistedState): GoalRef | null {
  const list = openGoals(s.boards);
  if (!list.length) return null;
  const k = dayKey();
  const picked = s.focus?.date === k ? list.find((g) => g.item.id === s.focus!.itemId) : undefined;
  if (picked) return picked;
  const n = Math.floor(new Date().setHours(12) / 86400000);
  return list[n % list.length];
}
export function achieve(ref: GoalRef) {
  const at = Date.now();
  patchGoal(ref.board.id, ref.item.id, { achievedAt: at });
  setState((s) => ({
    achievements: [
      { id: ref.item.id, title: ref.goal.title, src: ref.item.src, at, boardName: ref.board.name, steps: ref.goal.steps.length, why: ref.goal.why },
      ...s.achievements.filter((a) => a.id !== ref.item.id),
    ],
  }));
  markToday();
}
export function unachieve(boardId: string, itemId: string) {
  patchGoal(boardId, itemId, { achievedAt: undefined });
  setState((s) => ({ achievements: s.achievements.filter((a) => a.id !== itemId) }));
}
