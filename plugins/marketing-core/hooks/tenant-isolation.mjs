#!/usr/bin/env node
// marketing-core · PreToolUse: con un cliente activo (MARKETING_TENANT), no se escribe en los datos de otro cliente.
// Evita mezclar marcas, voces o límites entre clientes. Sin cliente activo no interviene.
import { isTenantId, readStdinJson } from './lib.mjs';

const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const SHARED = new Set(['_schema', 'examples']);

// Devuelve el id de cliente si la ruta cae dentro de tenants/<id>/, o null.
export function tenantOf(path) {
  const m = String(path ?? '').replace(/\\/g, '/').match(/(?:^|\/)tenants\/([^/]+)\//);
  return m ? m[1] : null;
}

export function evaluate(input, active = process.env.MARKETING_TENANT) {
  if (!isTenantId(active)) return null;
  if (!WRITE_TOOLS.has(String(input.tool_name ?? ''))) return null;
  const ti = input.tool_input ?? {};
  const owner = tenantOf(ti.file_path ?? ti.notebook_path ?? ti.path);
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
