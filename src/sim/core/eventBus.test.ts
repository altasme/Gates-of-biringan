import { describe, expect, it, vi } from 'vitest';
import { EventBus } from './eventBus';

describe('EventBus', () => {
  it('delivers payloads and supports unsubscribe', () => {
    const bus = new EventBus<{ hit: number }>(); const fn = vi.fn();
    const off = bus.on('hit', fn);
    bus.emit('hit', 5); off(); bus.emit('hit', 6);
    expect(fn).toHaveBeenCalledTimes(1); expect(fn).toHaveBeenCalledWith(5);
  });
  it('allows a handler to unsubscribe itself during emit', () => {
    const bus = new EventBus<{ e: undefined }>(); const calls: string[] = [];
    const a = () => { calls.push('a'); bus.off('e', a); };
    bus.on('e', a); bus.on('e', () => calls.push('b'));
    bus.emit('e', undefined); bus.emit('e', undefined);
    expect(calls).toEqual(['a', 'b', 'b']);
  });
});
