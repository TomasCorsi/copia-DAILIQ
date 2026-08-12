export function useHaptics() {
  return {
    light: () => { try { navigator.vibrate?.(8); } catch {} },
    medium: () => { try { navigator.vibrate?.(18); } catch {} },
    success: () => { try { navigator.vibrate?.([10, 30, 40]); } catch {} },
    error: () => { try { navigator.vibrate?.([60, 20, 60]); } catch {} },
  };
}