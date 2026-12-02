import { IndexedDbSaveStorage } from './IndexedDbSaveStorage';
import { MemorySaveStorage, type SaveStorage } from './SaveStorage';

/** Picture quality: HIGH uses the 2x unit atlases and 1.5x backdrop, LOW uses 1x atlases and a 1x backdrop (about a quarter of the texture memory). */
export type Quality = 'auto' | 'high' | 'low';

export interface DeviceTestResult {
  at: string;
  build: string;
  device: string;
  /** Per stage: label, picture set, sprites, average fps, 95th-percentile frame time in ms, share of frames slower than 33 ms. */
  stages: { label: string; set: 'high' | 'low'; sprites: number; fps: number; p95: number; slowPct: number }[];
  recommended: 'high' | 'low';
}

export interface Settings { quality: Quality; lastTest?: DeviceTestResult }

const KEY = 'settings';
let storage: SaveStorage = new MemorySaveStorage();
export const settings: Settings = { quality: 'auto' };

/** Read the saved settings (call once at boot). Failures leave the defaults: settings must never stop the game from starting. */
export async function loadSettings(): Promise<void> {
  try {
    storage = new IndexedDbSaveStorage('gates-of-biringan-settings');
    const raw = await storage.get(KEY);
    if (raw) Object.assign(settings, JSON.parse(raw) as Partial<Settings>);
  } catch { storage = new MemorySaveStorage(); }
}

export async function saveSettings(): Promise<void> {
  try { await storage.set(KEY, JSON.stringify(settings)); } catch { /* keep playing without persistence */ }
}

/** The quality actually used: an explicit choice, or for AUTO the last device test's recommendation (HIGH when none has been run). */
export const effectiveQuality = (): 'high' | 'low' => {
  const forced = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('quality'); // ?quality=low or ?quality=high previews a quality without saving it
  if (forced === 'low' || forced === 'high') return forced;
  return settings.quality === 'auto' ? settings.lastTest?.recommended ?? 'high' : settings.quality;
};

/** Recommendation from a finished test: HIGH if it held 50 fps with a smooth 95th percentile at the larger load; else LOW. */
export function recommend(stages: DeviceTestResult['stages']): 'high' | 'low' {
  const hi = stages.filter((s) => s.set === 'high').sort((a, b) => b.sprites - a.sprites)[0];
  return hi && hi.fps >= 50 && hi.p95 <= 25 ? 'high' : 'low';
}
