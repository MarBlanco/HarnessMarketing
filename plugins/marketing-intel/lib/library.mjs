// marketing-intel · biblioteca en archivos: catálogo público compartido y estado por cliente.
// Catálogo: <raíz>/.marketing/intel/catalog/{items,snapshots}.jsonl. Cliente: <raíz>/tenants/<id>/intel/library.json.
// Ninguno de los dos se versiona (.gitignore). Lo vencido se borra con purgeExpired.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const TENANT_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const STATES = ['nuevo', 'analizado', 'descartado', 'usado'];

const catalogDir = (root) => join(root, '.marketing', 'intel', 'catalog');
export const readJsonl = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
export function writeAtomic(file, text) {
  mkdirSync(join(file, '..'), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, text, 'utf8');
  renameSync(tmp, file);
}
export const toJsonl = (rows) => (rows.length ? `${rows.map((r) => JSON.stringify(r)).join('\n')}\n` : '');

export function loadItems(root) {
  return readJsonl(join(catalogDir(root), 'items.jsonl'));
}
export function loadSnapshots(root) {
  return readJsonl(join(catalogDir(root), 'snapshots.jsonl'));
}

// Agrega o reemplaza por id y suma una fila de historial por video. Devuelve cuántos son nuevos y cuántos se actualizaron.
export function upsertItems(root, items) {
  const dir = catalogDir(root);
  const current = new Map(loadItems(root).map((i) => [i.id, i]));
  const snaps = loadSnapshots(root);
  let added = 0;
  let updated = 0;
  for (const it of items) {
    if (current.has(it.id)) updated += 1;
    else added += 1;
    current.set(it.id, it);
    snaps.push({ id: it.id, extractedAt: it.source.extractedAt, adapter: it.source.adapter, views: it.metrics.views.value, likes: it.metrics.likes?.value ?? null, comments: it.metrics.comments?.value ?? null, expiresAt: it.retention.expiresAt });
  }
  writeAtomic(join(dir, 'items.jsonl'), toJsonl([...current.values()]));
  writeAtomic(join(dir, 'snapshots.jsonl'), toJsonl(snaps));
  return { added, updated };
}

// Borra los registros cuya caducidad pasó (items y su historial). Lo manual no caduca (expiresAt nulo).
export function purgeExpired(root, now = new Date()) {
  const expired = (r) => r.expiresAt !== null && r.expiresAt !== undefined && Date.parse(r.expiresAt) <= now.getTime();
  const items = loadItems(root);
  const keep = items.filter((i) => !expired({ expiresAt: i.retention?.expiresAt }));
  const gone = new Set(items.filter((i) => !keep.includes(i)).map((i) => i.id));
  const snaps = loadSnapshots(root);
  const keepSnaps = snaps.filter((s) => !gone.has(s.id) && !expired(s));
  const dir = catalogDir(root);
  writeAtomic(join(dir, 'items.jsonl'), toJsonl(keep));
  writeAtomic(join(dir, 'snapshots.jsonl'), toJsonl(keepSnaps));
  return { itemsRemoved: items.length - keep.length, snapshotsRemoved: snaps.length - keepSnaps.length };
}

function tenantFile(root, tenant) {
  if (!TENANT_ID.test(String(tenant))) throw new Error(`identificador de cliente inválido: ${tenant}`);
  return join(root, 'tenants', tenant, 'intel', 'library.json');
}

export function getStates(root, tenant) {
  const f = tenantFile(root, tenant);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
}

// Etiquetas y estado de un video para un cliente. Un cliente nunca escribe en el archivo de otro.
export function setState(root, tenant, videoId, { status, tags } = {}) {
  if (status !== undefined && !STATES.includes(status)) throw new Error(`estado inválido: ${status}`);
  const all = getStates(root, tenant);
  const prev = all[videoId] ?? { status: 'nuevo', tags: [] };
  all[videoId] = { status: status ?? prev.status, tags: tags ?? prev.tags };
  writeAtomic(tenantFile(root, tenant), `${JSON.stringify(all, null, 2)}\n`);
  return all[videoId];
}

// Líneas base por canal (mediana de vistas de sus últimos videos). Caducan con el resto del catálogo.
const baselinesFile = (root) => join(catalogDir(root), 'baselines.json');
export function loadBaselines(root, now = new Date()) {
  const f = baselinesFile(root);
  const all = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
  return Object.fromEntries(Object.entries(all).filter(([, b]) => !b.expiresAt || Date.parse(b.expiresAt) > now.getTime()));
}
export function saveBaseline(root, channelId, baseline, expiresAt) {
  const all = loadBaselines(root);
  all[channelId] = { ...baseline, expiresAt };
  writeAtomic(baselinesFile(root), `${JSON.stringify(all, null, 2)}
`);
}
