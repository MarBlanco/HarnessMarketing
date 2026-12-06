#!/usr/bin/env node
// marketing-core · PreToolUse (Write|Edit|MultiEdit): datos personales de varias personas solo dentro de la carpeta del cliente.
// Cinco o más correos o teléfonos distintos en una escritura fuera de tenants/<id>/(leads|outreach|crm)/ piden confirmación.
// Los datos de leads son personales: viven en el perfil del cliente (fuera de git), nunca en docs, plugins ni ejemplos.
// Si el hook falla, pide confirmación (falla cerrado).
import { posix } from 'node:path';
import { leaf, readStdinJson } from './lib.mjs';

const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit']);
const THRESHOLD = 5;
const ALLOWED = /(^|\/)tenants\/[a-z0-9-]+\/(leads|outreach|crm)\//i;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE = /(?<![\w.])\+?\d[\d\s().-]{7,18}\d(?![\w])/g;

export function personalContacts(text) {
  const found = new Set();
  for (const e of text.match(EMAIL) ?? []) if (!/@(example|ejemplo)\.|\.(test|invalid)$|noreply/i.test(e)) found.add(e.toLowerCase());
  for (const p of text.match(PHONE) ?? []) {
    const digits = p.replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15 && !/^\d{4}[-/]\d{2}[-/]\d{2}/.test(p.trim())) found.add(digits);
  }
  return found.size;
}

export function evaluate(input) {
  if (!WRITE_TOOLS.has(String(input.tool_name ?? ''))) return null;
  const ti = input.tool_input ?? {};
  const raw = String(ti.file_path ?? ti.path ?? '').replace(/\\/g, '/');
  if (!raw) return null;
  const path = posix.normalize(raw);
  const text = ti.content ?? ti.new_string ?? (Array.isArray(ti.edits) ? ti.edits.map((e) => e.new_string).join('\n') : '');
  if (!text || ALLOWED.test(path)) return null;
  const n = personalContacts(String(text));
  if (n < THRESHOLD) return null;
  return ['ask', `La escritura en ${leaf(path)} incluye ${n} correos o teléfonos distintos. Los datos de leads van en tenants/<cliente>/leads/ (fuera de git), con permiso de las personas. Requiere confirmación humana.`];
}

async function main() {
  let decision;
  try {
    decision = evaluate(await readStdinJson());
  } catch (err) {
    decision = ['ask', `lead-data-guard falló (${err.message}). Por seguridad se pide confirmación.`];
  }
  if (!decision) return;
  const [permissionDecision, reason] = decision;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason: `[marketing] ${reason}` } }));
}

if (process.argv[1]?.endsWith('lead-data-guard.mjs')) await main();
