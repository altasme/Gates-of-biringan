/** Haptic feedback. Web: the Vibration API where present; Capacitor Haptics joins with the APK build. */
export type HapticKind = 'light' | 'heavy';

export function haptic(kind: HapticKind): void {
  try {
    navigator.vibrate?.(kind === 'heavy' ? [30, 20, 40] : 12);
  } catch { /* unsupported or blocked: ignore */ }
}
