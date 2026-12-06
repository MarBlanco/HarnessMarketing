#!/usr/bin/env node
// marketing-core · PostToolUse (Write|Edit|MultiEdit): control de ventas sociales en modo aviso.
// Revisa borradores de mensajes, DMs, secuencias y WhatsApp en tenants/<id>/(outreach|sales)/ o con
// "outreach", "dm", "secuencia" o "whatsapp" en el nombre. Nunca bloquea: devuelve contexto para corregir.
// Qué mira: baja visible, contacto previo inventado, presión o culpa, origen dudoso del contacto,
// datos personales pegados y las afirmaciones del gate M2 (que claims-lint no revisa dentro de tenants/).
import { lintClaims } from './claims-lint.mjs';
import { leaf, readStdinJson } from './lib.mjs';

const TEXT_EXT = /\.(md|txt)$/i;
const IN_OUTREACH = /(^|\/)tenants\/[a-z0-9-]+\/(outreach|sales)\//i;
const NAMED = /(^|[-_.])(outreach|dm|dms|secuencia|sequence|whatsapp|mensajes?)([-_.]|$)/i;

const OPT_OUT = /(darte de baja|dame de baja|date de baja|\bBAJA\b|opt[- ]?out|unsubscribe|\bSTOP\b|no (me )?escrib[ií]s|no (me )?escribas|avis[aá]me[^.\n]{0,30}(no|y) (te )?(escribo|molesto|sigo)|si no quer[eé]s (recibir|que te)|si no te interesa|no quer[eé]s (recibir|m[aá]s))/i;

const RULES = [
  [/\b(como (hablamos|quedamos|te cont[eé])|te escribo de nuevo porque no (respondiste|contestaste)|vi que (abriste|le[ií]ste|visualizaste)|ya te escrib[ií])\b/i, 'contacto previo o lectura que no consta: solo si está registrado [dato del cliente]'],
  [/(?<![\p{L}\d])([uú]ltima (oportunidad|chance)|te vas a (arrepentir|quedar afuera)|vas a perder|todos (ya )?(compraron|se anotaron)|no seas?\b[^.\n]{0,20}(tacaño|vago)|si no (compr[aá]s|respond[eé]s) (hoy|ya))/iu, 'presión o culpa: no se usa para cerrar una venta'],
  [/\b(base|lista) (comprada|adquirida|de terceros)|scrap(e|ing|eamos|eado)|extra[ií]d[oa]s? de (instagram|tiktok|facebook|linkedin)|sin que (lo )?sepan\b/i, 'origen del contacto dudoso: solo se escribe a quien interactuó o dio su permiso'],
  [/\b(soy|te escribe) (un|una) (cliente|amigo|amiga|seguidor)\b|\bperfil falso\b|\bcuenta (falsa|paralela)\b/i, 'identidad falsa: el mensaje sale con la identidad real de la marca o de la persona'],
];
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE = /(?<![\w.])\+?\d[\d\s().-]{7,18}\d(?![\w])/g;

const personalData = (text) => {
  const emails = (text.match(EMAIL) ?? []).filter((e) => !/@(example|ejemplo)\.|\.(test|invalid)$|noreply/i.test(e));
  const phones = (text.match(PHONE) ?? []).filter((p) => {
    const digits = p.replace(/\D/g, '').length;
    return digits >= 8 && digits <= 15 && !/^\d{4}[-/]\d{2}[-/]\d{2}/.test(p.trim());
  });
  return emails.length + phones.length;
};

export function isOutreachPath(path) {
  const p = String(path ?? '').replace(/\\/g, '/');
  return TEXT_EXT.test(p) && (IN_OUTREACH.test(p) || NAMED.test(leaf(p)));
}

export function lintSales(text, { whole = true } = {}) {
  const findings = [];
  if (whole && text.trim() && !OPT_OUT.test(text)) findings.push({ line: 1, why: 'sin forma visible de decir que no (baja o «no quiero más mensajes»)' });
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || /\[(dato del cliente|fuente|hip[óo]tesis)\b[^\]]*\]/i.test(line)) return;
    for (const [re, why] of RULES) if (re.test(line)) findings.push({ line: i + 1, why, text: line.trim().slice(0, 100) });
  });
  for (const f of lintClaims(text)) findings.push(f);
  const pii = personalData(text);
  if (pii >= 1) findings.push({ line: 1, why: `${pii} dato(s) personal(es) (correo o teléfono) en el borrador: se guardan solo con permiso y fuera del texto del mensaje` });
  return findings;
}

export function evaluate(input) {
  const ti = input.tool_input ?? {};
  const path = ti.file_path ?? '';
  if (!isOutreachPath(path)) return null;
  const whole = typeof ti.content === 'string';
  const text = ti.content ?? ti.new_string ?? (Array.isArray(ti.edits) ? ti.edits.map((e) => e.new_string).join('\n') : '');
  if (!text) return null;
  const findings = lintSales(text, { whole });
  if (!findings.length) return null;
  const shown = findings.slice(0, 8).map((f) => `  - línea ${f.line}: ${f.why}${f.text ? ` → «${f.text}»` : ''}`).join('\n');
  return `[marketing ventas] ${leaf(path)}: ${findings.length} aviso(s) antes de pedir aprobación.\n${shown}\nCorregí o marcá con [dato del cliente]. Ningún mensaje sale sin aprobación humana (M6); revisá con el agente outreach-reviewer.`;
}

async function main() {
  try {
    const msg = evaluate(await readStdinJson());
    if (msg) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: msg } }));
  } catch (err) {
    process.stderr.write(`marketing sales-lint: ${err.message}\n`);
  }
}

if (process.argv[1]?.endsWith('sales-lint.mjs')) await main();
