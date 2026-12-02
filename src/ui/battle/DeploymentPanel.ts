import Phaser from 'phaser';
import { Button } from '../Button';
import type { BattleLayout } from './layout';
import { MARGIN } from './layout';

export interface DeployButtonState { name: string; classLabel: string; troops: number; quantity: number; cost: number; reason?: string }

/** Bottom deployment row (v3.5 §7): one button per unit with its name, remaining quantity and Command cost. */
export class DeploymentPanel {
  private readonly buttons = new Map<string, Button>();

  /** `portrait` gives each unit's card picture: texture key, frame and the art's feet origin. */
  constructor(scene: Phaser.Scene, unitIds: string[], onDeploy: (id: string) => void, portrait?: (id: string) => [string, string, [number, number]]) {
    for (const id of unitIds) {
      const b = new Button(scene, 0, 0, id, () => onDeploy(id), { width: 200, fontSize: 14 });
      b.setDepth(2000);
      if (portrait) { const [tex, frame, origin] = portrait(id); b.setIcon(tex, frame, origin); }
      this.buttons.set(id, b);
    }
  }

  button(id: string): Button | undefined { return this.buttons.get(id); }

  layout(l: BattleLayout): void {
    const n = this.buttons.size, gap = 8;
    const w = (l.width - 2 * MARGIN - gap * (n - 1)) / n;
    let i = 0;
    for (const b of this.buttons.values()) { b.setBoxHeight(96); b.setBoxWidth(w); b.setPosition(MARGIN + w / 2 + i * (w + gap), l.deployY); i++; }
  }

  update(states: Record<string, DeployButtonState>): void {
    for (const [id, b] of this.buttons) {
      const st = states[id];
      if (!st) continue;
      const lines = [st.name.toUpperCase(), `${st.classLabel} · ${st.troops} ${st.troops === 1 ? 'troop' : 'troops'}`, `×${st.quantity}   ◆ ${st.cost}`];
      if (st.reason) lines.push(st.reason);
      b.setLabel(lines.join('\n')).setEnabled(!st.reason);
    }
  }
}
