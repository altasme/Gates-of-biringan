/**
 * Sound hooks (SPEC Phase 2). The game calls `sfx.play(name)` at every moment that needs a sound; no audio
 * ships yet. Real, licensed recordings are wired in later (no AI-made sound: docs/ART_BIBLE.md).
 */
export type SfxName = 'deploy' | 'attack' | 'arrow' | 'hit' | 'death' | 'rally' | 'kapreHit' | 'victory' | 'defeat' | 'ui';

export interface Sfx { play(name: SfxName): void }

export class NullSfx implements Sfx { play(): void { /* silent until sounds are added */ } }

/** Records calls, for tests and for the on-screen debug counters. */
export class RecordingSfx implements Sfx {
  readonly played: SfxName[] = [];
  play(name: SfxName): void { this.played.push(name); }
}

let current: Sfx = new NullSfx();
export const sfx: Sfx = { play: (n) => current.play(n) };
export function setSfx(next: Sfx): void { current = next; }
