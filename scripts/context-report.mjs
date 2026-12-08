#!/usr/bin/env node
// Carga de contexto aproximada por plugin: cantidad de skills y caracteres de nombre + descripción (lo que el modelo ve al arrancar).
// Es un indicador de tamaño, no una medición de tokens. Uso: node scripts/context-report.mjs [--json]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export function describeSkill(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const name = m[1].match(/^name:\s*(.+)$/m)?.[1]?.trim() ?? '';
  const lines = m[1].split(/\r?\n/);
  const i = lines.findIndex((l) => l.startsWith('description:'));
  if (i < 0) return { name, description: '' };
  let d = lines[i].replace(/^description:\s*/, '').replace(/^[>|][-+]?$/, '');
  for (let j = i + 1; j < lines.length && /^\s+\S/.test(lines[j]); j += 1) d += ` ${lines[j].trim()}`;
  return { name, description: d.trim() };
}
export function report(root = repo) {
  const out = [];
  for (const p of readdirSync(join(root, 'plugins')).sort()) {
    const dir = join(root, 'plugins', p, 'skills');
    if (!existsSync(dir)) continue;
    let skills = 0;
    let chars = 0;
    let longest = { name: '', chars: 0 };
    for (const s of readdirSync(dir)) {
      const f = join(dir, s, 'SKILL.md');
      if (!existsSync(f)) continue;
      const d = describeSkill(readFileSync(f, 'utf8'));
      if (!d) continue;
      const c = d.name.length + d.description.length;
      skills += 1;
      chars += c;
      if (c > longest.chars) longest = { name: d.name, chars: c };
    }
    out.push({ plugin: p, skills, chars, avg: skills ? Math.round(chars / skills) : 0, longest });
  }
  return out;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = report();
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 2));
  else {
    for (const r of rows) console.log(`${r.plugin.padEnd(24)} ${String(r.skills).padStart(4)} skills ${String(r.chars).padStart(7)} car. (prom. ${r.avg}; mayor: ${r.longest.name} ${r.longest.chars})`);
    console.log(`${'TOTAL'.padEnd(24)} ${String(rows.reduce((a, r) => a + r.skills, 0)).padStart(4)} skills ${String(rows.reduce((a, r) => a + r.chars, 0)).padStart(7)} car.`);
  }
}
