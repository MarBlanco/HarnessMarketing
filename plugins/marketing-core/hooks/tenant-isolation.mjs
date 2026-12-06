#!/usr/bin/env node
// marketing-core · PreToolUse: con un cliente activo (MARKETING_TENANT), no se escribe en los datos de otro cliente.
// Evita mezclar marcas, voces o límites entre clientes. Sin cliente activo no interviene.
import { existsSync, realpathSync } from 'node:fs';
import { posix } from 'node:path';
import { isTenantId, readStdinJson } from './lib.mjs';

const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const SHARED = new Set(['_schema', 'examples']);

// Resuelve la ruta antes de comparar: separadores, "//", "..", y enlaces simbólicos del ancestro existente más profundo.
function resolved(path, cwd) {
  let s = String(path ?? '').replace(/\\/g, '/');
  if (!s) return '';
  if (cwd && !/^([a-z]:)?\//i.test(s)) s = `${String(cwd).replace(/\\/g, '/')}/${s}`;
  s = posix.normalize(s);
  try {
    let dir = s;
    const tail = [];
    while (dir && !existsSync(dir)) {
      const up = posix.dirname(dir);
      if (up === dir) return s;
      tail.unshift(posix.basename(dir));
      dir = up;
    }
    return posix.join(realpathSync(dir).replace(/\\/g, '/'), ...tail);
  } catch {
    return s;
  }
}

// Devuelve el id de cliente (en minúsculas) si la ruta cae dentro de tenants/<id>/, o null.
export function tenantOf(path, cwd) {
  const m = resolved(path, cwd).match(/(?:^|\/)tenants\/([^/]+)\//i);
  return m ? m[1].toLowerCase() : null;
}

export function evaluate(input, active = process.env.MARKETING_TENANT) {
  if (!isTenantId(active)) return null;
  if (!WRITE_TOOLS.has(String(input.tool_name ?? ''))) return null;
  const ti = input.tool_input ?? {};
  const owner = tenantOf(ti.file_path ?? ti.notebook_path ?? ti.path, input.cwd);
  if (!owner || SHARED.has(owner) || owner === active) return null;
  return ['deny', `El cliente activo es "${active}", pero esta escritura es sobre datos de "${owner}". Cambiá MARKETING_TENANT si es a propósito.`];
}

async function main() {
  let decision;
  try {
    decision = evaluate(await readStdinJson());
  } catch (err) {
    decision = ['ask', `tenant-isolation falló (${err.message}). Por seguridad se pide confirmación.`];
  }
  if (!decision) return;
  const [permissionDecision, reason] = decision;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason: `[marketing] ${reason}` } }));
}

if (process.argv[1]?.endsWith('tenant-isolation.mjs')) await main();
