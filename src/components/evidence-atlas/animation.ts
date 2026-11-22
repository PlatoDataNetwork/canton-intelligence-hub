export function easeOutCubic(progress: number) { return 1 - Math.pow(1 - Math.min(1, Math.max(0, progress)), 3); }
export function interpolatedValue(target: number, progress: number) { return target * easeOutCubic(progress); }
export function progressPercent(value: number, maximum: number) { return maximum > 0 ? Math.min(100, Math.max(0, value / maximum * 100)) : 0; }
export function formatNumber(value: number) { return Math.round(value).toLocaleString('en-US'); }
