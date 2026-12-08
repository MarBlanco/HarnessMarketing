#!/usr/bin/env node
// Coherencia del Marketing-Harness: marketplace, plugins, versiones, hooks, agentes,
// perfiles de marca (contra tenants/_schema/brand.schema.json) y contratos de formato.
// Sin dependencias. Uso: node scripts/check-consistency.mjs
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const err = (m) => errors.push(m);
const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch (e) {
    err(`${p}: JSON inválido (${e.message})`);
    return null;
  }
};

// --- Validador mínimo de JSON Schema (subconjunto usado por brand.schema.json) ---
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
const typeOk = (t, v) => (t === 'number' ? typeof v === 'number' : t === 'integer' ? Number.isInteger(v) : typeOf(v) === t);
export function validate(schema, value, path = '$') {
  const out = [];
  if ('const' in schema && value !== schema.const) out.push(`${path}: debe ser ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) out.push(`${path}: valor fuera de ${JSON.stringify(schema.enum)}`);
  if (schema.type) {
    const types = [].concat(schema.type);
    if (!types.some((t) => typeOk(t, value))) {
      out.push(`${path}: tipo ${typeOf(value)} no permitido (${types.join('|')})`);
      return out;
    }
  }
  if (typeof value === 'string') {
    if (schema.minLength && value.length < schema.minLength) out.push(`${path}: muy corto`);
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) out.push(`${path}: no cumple ${schema.pattern}`);
  }
  if (typeof value === 'number' && schema.minimum !== undefined && value < schema.minimum) out.push(`${path}: menor que ${schema.minimum}`);
  if (Array.isArray(value)) {
    if (schema.minItems && value.length < schema.minItems) out.push(`${path}: faltan elementos (mínimo ${schema.minItems})`);
    if (schema.items) value.forEach((v, i) => out.push(...validate(schema.items, v, `${path}[${i}]`)));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const k of schema.required ?? []) if (!(k in value)) out.push(`${path}: falta "${k}"`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties?.[k]) out.push(...validate(schema.properties[k], v, `${path}.${k}`));
      else if (schema.additionalProperties === false) out.push(`${path}: propiedad no permitida "${k}"`);
    }
  }
  return out;
}

// --- Material incorporado: manifiesto, hashes y licencias ---
const manifest = readJson(join(repo, 'third-party.manifest.json'));
const vendored = new Set();
const sha = (p) => { let b = readFileSync(p); if (!/\.(png|jpe?g|gif|pdf|woff2?)$/i.test(p)) b = Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'); return createHash('sha256').update(b).digest('hex'); }; // hash sin depender de CRLF/LF (git normaliza finales de línea)
const ALLOWED = /^(MIT|Apache-2.0|BSD|ISC)/;
const BANNED_TEXT = /(GNU (Affero )?General Public License|Elastic License|Attribution-NonCommercial|PolyForm Noncommercial)/i;
for (const item of manifest?.items ?? []) {
  if (!ALLOWED.test(item.license ?? '')) err(`manifiesto: licencia no permitida (${item.license}) en ${item.to}`);
  if (!/^[0-9a-f]{40}$/.test(item.commit ?? '')) err(`manifiesto: commit no fijado en ${item.to}`);
  const lf = join(repo, item.licenseFile ?? '');
  if (!item.licenseFile || !existsSync(lf)) err(`manifiesto: falta el archivo de licencia de ${item.to}`);
  else if (sha(lf) !== item.licenseSha256) err(`manifiesto: la licencia de ${item.to} fue modificada`);
  for (const f of item.files) {
    const p = join(repo, f.path);
    vendored.add(f.path);
    if (!existsSync(p)) err(`manifiesto: falta ${f.path}`);
    else if (sha(p) !== f.sha256) err(`manifiesto: ${f.path} fue modificado (hash distinto)`);
  }
}
function scanLicenses(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') scanLicenses(p); } // node_modules: lo instala cada persona, no se redistribuye
    else if (/^(LICENSE|LICENCE|COPYING)/i.test(e.name) && BANNED_TEXT.test(readFileSync(p, 'utf8').slice(0, 4000))) err(`licencia no permitida en ${p}`);
  }
}
scanLicenses(join(repo, 'plugins'));

// --- Marketplace, plugins y versiones ---
const lock = readJson(join(repo, 'harness.lock.json'));
const market = readJson(join(repo, '.claude-plugin', 'marketplace.json'));
for (const p of market?.plugins ?? []) {
  const dir = resolve(repo, p.source);
  const manifest = existsSync(join(dir, '.claude-plugin', 'plugin.json')) ? readJson(join(dir, '.claude-plugin', 'plugin.json')) : null;
  if (!manifest) {
    err(`marketplace: ${p.name} sin .claude-plugin/plugin.json en ${p.source}`);
    continue;
  }
  if (manifest.name !== p.name) err(`${p.name}: el nombre del plugin.json es "${manifest.name}"`);
  if (lock?.plugins?.[p.name]?.version !== manifest.version) err(`${p.name}: versión del lock (${lock?.plugins?.[p.name]?.version}) distinta de plugin.json (${manifest.version})`);

  // Hooks: cada comando debe apuntar a un archivo existente.
  const hooksFile = join(dir, 'hooks', 'hooks.json');
  if (existsSync(hooksFile)) {
    const hooks = readJson(hooksFile);
    for (const groups of Object.values(hooks?.hooks ?? {})) {
      for (const g of groups) {
        for (const h of g.hooks ?? []) {
          const m = h.command?.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"\s]+)/);
          if (m && !existsSync(join(dir, m[1]))) err(`${p.name}: hook apunta a "${m[1]}" que no existe`);
        }
      }
    }
  }

  // Agentes: frontmatter con name, description y tools; solo lectura salvo Write explícito.
  const agentsDir = join(dir, 'agents');
  if (existsSync(agentsDir)) {
    for (const f of readdirSync(agentsDir).filter((x) => x.endsWith('.md'))) {
      if (vendored.has(`plugins/${p.name}/agents/${f}`)) continue; // incorporado sin modificar: lo cubre el manifiesto
      const text = readFileSync(join(agentsDir, f), 'utf8');
      const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
      for (const k of ['name', 'description', 'tools']) if (!new RegExp(`^${k}:`, 'm').test(fm)) err(`${p.name}/agents/${f}: frontmatter sin "${k}"`);
      if (/^tools:.*\b(Edit|MultiEdit|NotebookEdit)\b/m.test(fm)) err(`${p.name}/agents/${f}: un agente de revisión no debe tener Edit`);
    }
  }
}

// --- Perfiles de marca contra el esquema ---
const schema = readJson(join(repo, 'tenants', '_schema', 'brand.schema.json'));
const tenantFiles = [];
for (const base of ['examples']) {
  const d = join(repo, 'tenants', base);
  if (existsSync(d)) for (const f of readdirSync(d).filter((x) => x.endsWith('.json'))) tenantFiles.push(join(d, f));
}
for (const f of tenantFiles) {
  const data = readJson(f);
  if (schema && data) for (const e of validate(schema, data)) err(`${f}: ${e}`);
  if (data && !f.endsWith(`${data.id}.json`)) err(`${f}: el archivo debe llamarse "${data.id}.json"`);
  if (data && f.includes('examples') && data.example !== true) err(`${f}: los perfiles en examples/ deben llevar "example": true`);
}

// --- Contratos de formato (YAML plano, sin librería): claves obligatorias ---
const contractsDir = join(repo, 'contracts');
const CONTRACT_KEYS = ['format', 'version', 'platform', 'risk_tier', 'required_inputs', 'structure', 'claims_policy', 'human_review_required_when'];
if (existsSync(contractsDir)) {
  for (const f of readdirSync(contractsDir).filter((x) => x.endsWith('.yaml'))) {
    const text = readFileSync(join(contractsDir, f), 'utf8');
    for (const k of CONTRACT_KEYS) if (!new RegExp(`^${k}:`, 'm').test(text)) err(`contracts/${f}: falta la clave "${k}"`);
    const fmt = text.match(/^format:\s*(\S+)/m)?.[1];
    if (fmt && `${fmt}.yaml` !== f) err(`contracts/${f}: "format" (${fmt}) no coincide con el nombre del archivo`);
  }
}

// --- Aviso de terceros: todo componente vendorizado debe estar en THIRD_PARTY.md ---
const third = existsSync(join(repo, 'THIRD_PARTY.md')) ? readFileSync(join(repo, 'THIRD_PARTY.md'), 'utf8') : '';
for (const s of Object.keys(manifest?.sources ?? {})) if (!third.includes(s)) err(`THIRD_PARTY.md no menciona la fuente "${s}"`);
for (const v of lock?.provenance?.['third-party-vendored'] ?? []) {
  if (!v.license || !v.source || !v.commit) err(`lock: componente vendorizado sin fuente, commit o licencia: ${JSON.stringify(v)}`);
  else if (!third.includes(v.source)) err(`THIRD_PARTY.md no menciona "${v.source}"`);
  if (/^(ELv2|Elastic|GPL|AGPL|CC-BY-NC)/i.test(v.license ?? '')) err(`lock: licencia no permitida (${v.license}) en ${v.source}`);
}

if (errors.length) {
  console.error(`FAIL: ${errors.length} problema(s)`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`OK: marketplace, versiones, hooks, agentes, ${tenantFiles.length} perfil(es) de marca y contratos coherentes`);
