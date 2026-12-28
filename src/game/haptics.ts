export function buzz(ms: number | number[]) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* Vibration is optional and may be unavailable in some browsers. */
  }
}
