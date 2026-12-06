#!/usr/bin/env node
// marketing-core · SessionStart: anuncia el cliente activo y sus límites.
// Cliente activo: variable MARKETING_TENANT (id) → tenants/<id>/brand.json o tenants/examples/<id>.json.
// Solo lee archivos locales; no hace red ni modifica nada.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isTenantId, readStdinJson } from './lib.mjs';

function loadTenant(cwd, id) {
  for (const file of [join(cwd, 'tenants', id, 'brand.json'), join(cwd, 'tenants', 'examples', `${id}.json`)]) {
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  }
  return null;
}

export function announce(cwd, tenantId) {
  const lines = ['[marketing] Nada se publica, envía ni gasta sin aprobación humana explícita. Datos de plataformas solo de documentación oficial.'];
  if (!tenantId) {
    const ids = [];
    for (const dir of [join(cwd, 'tenants'), join(cwd, 'tenants', 'examples')]) {
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir, { withFileTypes: true })) {
        if (f.isDirectory() && f.name !== 'examples' && !f.name.startsWith('_')) ids.push(f.name);
        else if (f.isFile() && f.name.endsWith('.json') && dir.endsWith('examples')) ids.push(`${f.name.replace(/\.json$/, '')} (ejemplo)`);
      }
    }
    if (ids.length) lines.push(`Clientes disponibles: ${ids.join(', ')}. Definí MARKETING_TENANT=<id> para cargar uno.`);
    return lines.join('\n');
  }
  if (!isTenantId(tenantId)) return `${lines[0]}\nMARKETING_TENANT inválido: solo minúsculas, números y guiones.`;
  const t = loadTenant(cwd, tenantId);
  if (!t) return `${lines[0]}\nCliente "${tenantId}" no encontrado en tenants/.`;
  const on = (t.channels ?? []).filter((c) => c.enabled).map((c) => c.platform).join(', ') || 'ninguno';
  lines.push(
    `Cliente activo: ${t.displayName}${t.example ? ' (DATOS DE EJEMPLO)' : ''} · estado ${t.status ?? 'sin estado'} · idioma ${t.locale?.language}-${t.locale?.region}${t.locale?.voseo ? ' con voseo' : ''}.`,
    `Canales activos: ${on}. Tono: ${(t.voice?.tone ?? []).join(', ')}.`,
    `Nunca mencionar: ${(t.limits?.neverMention ?? []).join('; ') || '—'}. Revisión humana obligatoria: ${(t.limits?.requiresHumanReview ?? []).join('; ') || '—'}.`,
  );
  return lines.join('\n');
}

try {
  if (process.argv[1]?.endsWith('session-start.mjs')) {
    const input = await readStdinJson();
    process.stdout.write(`${announce(input.cwd || process.cwd(), process.env.MARKETING_TENANT)}\n`);
  }
} catch (err) {
  process.stderr.write(`marketing session-start: ${err.message}\n`);
}
