// marketing-intel · piezas comunes: métricas rotuladas y utilidades de fecha.
export const real = (value, note) => ({ value, kind: 'real', ...(note ? { note } : {}) });
export const estimado = (value, note) => ({ value, kind: 'estimado', ...(note ? { note } : {}) });
export const noDisponible = (note) => ({ value: null, kind: 'no_disponible', ...(note ? { note } : {}) });

// Número entero que llega como texto (la API de YouTube devuelve las cifras como cadenas) o null.
export function toCount(v) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export const addDays = (date, days) => new Date(date.getTime() + days * 86400000);

export const median = (xs) => {
  const a = xs.filter((x) => Number.isFinite(x)).sort((p, q) => p - q);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

// Duración ISO 8601 de YouTube (PT1H2M3S) a segundos, o null si no se entiende.
export function isoDurationToSec(iso) {
  const text = String(iso ?? '');
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(text);
  if (!m || text === 'P' || text === 'PT') return null;
  return Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0);
}
