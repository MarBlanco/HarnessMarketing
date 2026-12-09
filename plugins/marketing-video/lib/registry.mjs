// Registro de publicaciones: qué gancho y qué portada llevó cada video y cómo rindió. Es un archivo JSON local, sin servicios.
// Lo cargan personas con datos reales de la plataforma: el harness no inventa ni estima métricas y no publica nada.
// Con pocas publicaciones no se concluye: el informe lo dice en vez de elegir un «ganador».
export const HOOK_TYPES = ['pregunta', 'contraste', 'resultado', 'lista', 'escena', 'invitacion', 'otro'];
export const MIN_PER_GROUP = 5;
export const METRICS = ['views', 'likes', 'comments', 'shares', 'saves', 'avgWatchSeconds', 'retention3s'];

export const emptyRegistry = () => ({ version: 1, entries: [] });

export function addEntry(reg, { id, video, platform, hookText, hookType = 'otro', cover, coverVariant, published, note }) {
  if (!id || !/^[a-z0-9][a-z0-9._-]*$/i.test(id)) throw new Error('id inválido: letras, números, punto, guion');
  if (reg.entries.some((e) => e.id === id)) throw new Error(`ya existe el id ${id}`);
  if (!video) throw new Error('falta el video');
  if (!HOOK_TYPES.includes(hookType)) throw new Error(`tipo de gancho desconocido (${HOOK_TYPES.join(', ')})`);
  if (published && !/^\d{4}-\d{2}-\d{2}$/.test(published)) throw new Error('published va como AAAA-MM-DD');
  reg.entries.push({ id, video, platform: platform ?? 'reels', hook: { text: hookText ?? '', type: hookType }, cover: { file: cover ?? null, variant: coverVariant ?? null }, published: published ?? null, note: note ?? '', metrics: [] });
  return reg;
}

export function addMetrics(reg, id, { date, ...values }) {
  const e = reg.entries.find((x) => x.id === id);
  if (!e) throw new Error(`no existe el id ${id}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new Error('date va como AAAA-MM-DD (cuándo se leyeron las métricas)');
  const m = { date };
  for (const k of METRICS) {
    if (values[k] === undefined) continue;
    const n = Number(values[k]);
    if (!Number.isFinite(n) || n < 0) throw new Error(`${k} debe ser un número >= 0`);
    m[k] = n;
  }
  if (Object.keys(m).length === 1) throw new Error(`indicá al menos una métrica (${METRICS.join(', ')})`);
  e.metrics.push(m);
  return reg;
}

const last = (e) => e.metrics.at(-1) ?? null;
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

// Agrupa por gancho o por variante de portada y promedia la última lectura de cada publicación.
export function report(reg, by = 'hook') {
  const key = (e) => (by === 'cover' ? e.cover.variant ?? 'sin variante' : e.hook.type);
  const groups = new Map();
  for (const e of reg.entries) {
    const m = last(e);
    if (!e.published || !m || m.views === undefined) continue;
    const g = groups.get(key(e)) ?? [];
    g.push({ e, m });
    groups.set(key(e), g);
  }
  return [...groups].map(([name, xs]) => ({
    grupo: name,
    publicaciones: xs.length,
    vistasPromedio: Math.round(avg(xs.map((x) => x.m.views))),
    guardadosPorMilVistas: avg(xs.filter((x) => x.m.saves !== undefined && x.m.views > 0).map((x) => (x.m.saves / x.m.views) * 1000)),
    retencion3s: avg(xs.filter((x) => x.m.retention3s !== undefined).map((x) => x.m.retention3s)),
    concluyente: xs.length >= MIN_PER_GROUP,
  }));
}

export function renderReport(rows, by) {
  if (!rows.length) return 'Sin publicaciones con métricas cargadas todavía: cargá las lecturas reales con `registry metrics`.';
  const f = (n, d = 1) => (n === null ? '–' : n.toFixed(d));
  const lines = [`# Rendimiento por ${by === 'cover' ? 'variante de portada' : 'tipo de gancho'}`, '', '| Grupo | Publicaciones | Vistas (prom.) | Guardados por mil vistas | Retención 3 s | Lectura |', '|---|---|---|---|---|---|'];
  for (const r of rows) lines.push(`| ${r.grupo} | ${r.publicaciones} | ${r.vistasPromedio} | ${f(r.guardadosPorMilVistas)} | ${f(r.retencion3s)} | ${r.concluyente ? 'comparable' : `pocos datos (mínimo ${MIN_PER_GROUP}): no concluir`} |`);
  lines.push('', 'Son datos propios de la cuenta y de pocas publicaciones: sirven para decidir qué seguir probando, no como prueba de que un gancho o una portada «funcione».');
  return lines.join('\n');
}
