#!/usr/bin/env node
// marketing-core · PostToolUse (Write|Edit|MultiEdit): gate M2 en modo aviso.
// Detecta afirmaciones fuertes, cifras y promesas sin fuente en piezas de texto.
// Nunca bloquea: devuelve contexto para que se corrija o se marque como hipótesis.
// Una línea queda cubierta si lleva [fuente: ...], [dato del cliente] o [hipótesis].
import { leaf, readStdinJson } from './lib.mjs';

const SOURCED = /\[(fuente|dato del cliente|hip[óo]tesis)\b[^\]]*\]/i;
const RULES = [
  [/\b(garantizad[oa]s?|garantizamos|sin riesgo|100\s?%\s?(efectiv|seguro|natural|garantizad)\w*|resultados? (asegurad|garantizad)\w*)/i, 'promesa absoluta o garantía'],
  [/\b(el|la|lo)\s+(mejor|único|primero|número\s?1|#1)\b|\bnúmero uno\b|\bel #1\b/i, 'superlativo no demostrable'],
  [/\b(cient[ií]ficamente (comprobad|probad)\w*|clínicamente (probad|comprobad)\w*|aprobado por)\b/i, 'respaldo científico o institucional sin fuente'],
  [/[+\-]?\d{2,}\s?%|\bx\s?\d+\b|\b\d+\s?veces (más|menos|mayor|menor)\b/i, 'cifra o porcentaje sin fuente'],
  [/\b(cura|sana|adelgaza|bajá de peso|baja de peso|elimina (las )?arrugas)\b/i, 'afirmación de salud o estética'],
  [/(?<![\p{L}\d])(últimas? (unidades|horas)|solo (hoy|por hoy)|stock limitado|oferta (termina|por tiempo limitado))(?![\p{L}\d])/iu, 'urgencia o escasez: debe ser real y confirmada por el cliente'],
  [/\b(testimonio|reseña|opinión de (un|una) cliente)\b/i, 'testimonio: debe ser real y con permiso'],
];
const TEXT_EXT = /\.(md|txt)$/i;
const SKIP_PATH = /(^|[\\/])(plugins|docs|node_modules|tenants|contracts|evals|\.claude)[\\/]|(^|[\\/])(CLAUDE|README|THIRD_PARTY|SKILL)\.md$/i;

export function lintClaims(text) {
  const findings = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || SOURCED.test(line)) return;
    for (const [re, why] of RULES) if (re.test(line)) findings.push({ line: i + 1, why, text: line.trim().slice(0, 100) });
  });
  return findings;
}

export function evaluate(input) {
  const ti = input.tool_input ?? {};
  const path = ti.file_path ?? '';
  if (!TEXT_EXT.test(path) || SKIP_PATH.test(path)) return null;
  const text = ti.content ?? ti.new_string ?? (Array.isArray(ti.edits) ? ti.edits.map((e) => e.new_string).join('\n') : '');
  if (!text) return null;
  const findings = lintClaims(text);
  if (!findings.length) return null;
  const shown = findings.slice(0, 8).map((f) => `  - línea ${f.line}: ${f.why} → «${f.text}»`).join('\n');
  return `[marketing M2] ${leaf(path)}: ${findings.length} afirmación(es) sin fuente.\n${shown}\nAgregá [fuente: ...], [dato del cliente] o [hipótesis], o reformulá. No inventes cifras ni testimonios.`;
}

async function main() {
  try {
    const msg = evaluate(await readStdinJson());
    if (msg) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: msg } }));
  } catch (err) {
    process.stderr.write(`marketing claims-lint: ${err.message}\n`);
  }
}

if (process.argv[1]?.endsWith('claims-lint.mjs')) await main();
