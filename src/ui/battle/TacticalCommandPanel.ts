import Phaser from 'phaser';
import type { BattleOrder } from '../../sim/field/types';
import { Button } from '../Button';
import type { BattleLayout } from './layout';
import { MARGIN } from './layout';

const ORDERS: { order: BattleOrder; label: string }[] = [{ order: 'hold', label: 'HOLD' }, { order: 'advance', label: 'ADVANCE' }, { order: 'retreat', label: 'RETREAT' }];

/** Bottom tactical row (v3.5 §10): HOLD / ADVANCE / RETREAT, exactly one highlighted. */
export class TacticalCommandPanel {
  private readonly buttons = new Map<BattleOrder, Button>();

  constructor(scene: Phaser.Scene, onOrder: (o: BattleOrder) => void) {
    for (const { order, label } of ORDERS) {
      const b = new Button(scene, 0, 0, label, () => onOrder(order), { width: 150, fontSize: 24 });
      b.setDepth(2000);
      this.buttons.set(order, b);
    }
  }

  button(o: BattleOrder): Button | undefined { return this.buttons.get(o); }

  layout(l: BattleLayout): void {
    let x = l.width - MARGIN;
    for (const { order } of [...ORDERS].reverse()) { this.buttons.get(order)?.setPosition(x - 75, l.controlsY); x -= 158; }
  }

  update(active: BattleOrder, enabled: boolean): void {
    for (const [o, b] of this.buttons) b.setHighlighted(o === active).setEnabled(enabled);
  }
}
