// marketing-intel · almacenamiento de los análisis audiovisuales por cliente (tenants/<id>/intel/av/breakdowns.jsonl, fuera de git).
import { join } from 'node:path';
import { readJsonl, TENANT_ID, toJsonl, writeAtomic } from './library.mjs';

const file = (root, tenant) => {
  if (!TENANT_ID.test(String(tenant))) throw new Error(`identificador de cliente inválido: ${tenant}`);
  return join(root, 'tenants', tenant, 'intel', 'av', 'breakdowns.jsonl');
};
export const loadBreakdowns = (root, tenant) => readJsonl(file(root, tenant));
export function upsertBreakdown(root, tenant, b) {
  const cur = new Map(loadBreakdowns(root, tenant).map((x) => [x.id, x]));
  const updated = cur.has(b.id);
  cur.set(b.id, b);
  writeAtomic(file(root, tenant), toJsonl([...cur.values()]));
  return { updated, total: cur.size };
}
