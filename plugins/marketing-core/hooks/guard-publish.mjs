#!/usr/bin/env node
// marketing-core · PreToolUse: nada se publica, envía ni gasta sin confirmación humana (ADR-004).
// - deny: archivos de secretos y credenciales de redes.
// - ask: envíos a plataformas y webhooks, gasto en anuncios, scripts de publicación (salvo --dry-run)
//        y herramientas MCP que escriben, publican, envían, generan o borran.
// Si el propio hook falla, pide confirmación (falla cerrado): es una red de seguridad de publicación.
import { isSecretPath, leaf, readStdinJson } from './lib.mjs';

const FILE_TOOLS = new Set(['Read', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit']);

const splitSegments = (cmd) => cmd.split(/[|;&\n]+/).map((s) => s.trim()).filter(Boolean);
const words = (seg) => seg.split(/\s+/).map((w) => w.replace(/^[<>]+|^['"(]+|['");]+$/g, '')).filter(Boolean);

// Hosts de las plataformas y de automatización por los que se publica o se envía.
const PLATFORM_HOSTS = /(graph\.facebook\.com|graph\.instagram\.com|open\.tiktokapis\.com|open-api\.tiktok\.com|business-api\.tiktok\.com|upload\.youtube\.com|youtube\.googleapis\.com|googleapis\.com\/(upload\/)?youtube|api\.whatsapp\.com|waba\.360dialog|hooks\.zapier\.com|hook\.[\w.]*make\.com|\/webhook(-test)?\/)/i;
// Intención de escritura en un comando de red.
const WRITE_INTENT = /(-X\s*(POST|PUT|PATCH|DELETE)\b|--request\s+(POST|PUT|PATCH|DELETE)\b|\s--data(-\w+)?\b|\s-d\s|\s-F\s|\s--form\b|\s--json\b|-Method\s+(Post|Put|Patch|Delete)\b|--upload-file|\s-T\s)/i;
// Rutas de la API de anuncios (gasto).
const ADS_PATH = /(\/act_\d+|\/adsets?\b|\/campaigns?\b|\/ads\b|\/adcreatives\b|\/ad_accounts\b|business-api\.tiktok\.com\/open_api\/[\w./]*(ad|campaign))/i;
// Scripts propios de publicación o envío (se permite con --dry-run).
const PUBLISH_SCRIPT = /\b(node|python3?|py|npx|bash|sh|pwsh|powershell)\b[^|;&\n]*\b(publish|send|post|schedule|broadcast|boost)[\w.-]*\.(m?js|py|sh|ps1)\b/i;

const READ_WORDS = new Set(['get', 'list', 'read', 'search', 'fetch', 'query', 'describe', 'status', 'schema', 'check', 'show', 'count', 'whoami', 'profiles']);
const WRITE_WORDS = new Set(['send', 'publish', 'post', 'schedule', 'reply', 'message', 'forward', 'create', 'update', 'delete', 'trash', 'remove', 'upload', 'generate', 'trigger', 'boost', 'buy', 'pay', 'charge', 'share', 'comment', 'invite', 'run']);
const wordsOf = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export function evaluateMcp(tool) {
  const suffix = tool.split('__').pop() ?? '';
  const ws = wordsOf(suffix).filter((w) => w !== 'tool');
  if (!ws.length) return null;
  // Lectura: empieza o termina en un verbo de lectura (getMessage, postsListTool, integrationList).
  if (READ_WORDS.has(ws[0]) || READ_WORDS.has(ws[ws.length - 1])) return null;
  const hit = ws.find((w) => WRITE_WORDS.has(w));
  return hit ? ['ask', `La herramienta ${suffix} puede publicar, enviar, generar o borrar ("${hit}"). Requiere confirmación humana.`] : null;
}

// Nombres de secretos buscados en todo el texto del comando (no solo por palabra): cubre `cat .env`, $(<.env),
// .env>/dev/stdout, HEAD:.env, python -c "open('.env')" y comillas partidas (.e''nv).
const SECRET_IN_TEXT = [
  /(?<![\w.-])\.env(?:\.[\w.-]*)?(?![\w-])/gi,
  /(?<![\w.-])id_(?:rsa|dsa|ecdsa|ed25519)(?![\w-])/gi,
  /(?<![\w-])\.(?:netrc|pgpass|credentials\.json)(?![\w-])/gi,
  /(?<![\w.-])[\w.-]*(?:client_secret|credentials?|tokens?|secrets?)[\w.-]*\.json(?![\w-])/gi,
];
const GLOB_TO_SECRET = /(?<![\w.-])\.(?:e|en|env)[*?[]|(?<![\w.-])\.\[/i;
const RECURSIVE_READ = /\b(?:grep|egrep|fgrep)\b[^|;&\n]*\s(?:-[a-zA-Z]*[rR][a-zA-Z]*|--recursive)\b|\bfindstr\b[^|;&\n]*\s\/s\b|\b(?:tar|zip|7z|robocopy|xcopy)\b/i;

function secretInText(cmd) {
  const flat = cmd.replace(/[`'"]/g, '');
  for (const variant of [flat.replace(/\\/g, '/'), flat.replace(/\\/g, '')]) {
    for (const re of SECRET_IN_TEXT) for (const m of variant.matchAll(re)) if (isSecretPath(m[0])) return m[0];
    if (GLOB_TO_SECRET.test(variant)) return 'patrón que puede resolver a .env';
  }
  return null;
}

export function evaluateBash(cmd) {
  const hidden = secretInText(cmd);
  if (hidden) return ['deny', `El comando referencia un archivo de secretos o credenciales (${hidden}). No se leen ni copian.`];
  if (RECURSIVE_READ.test(cmd)) return ['ask', 'Lectura recursiva o empaquetado: puede incluir archivos de secretos sin nombrarlos. Requiere confirmación humana.'];
  for (const seg of splitSegments(cmd)) {
    for (const raw of seg.split(/\s+/)) {
      const w = words(raw)[0];
      const target = w?.includes('=') ? w.slice(w.lastIndexOf('=') + 1) : w;
      if (isSecretPath(target)) return ['deny', `El comando referencia un archivo de secretos o credenciales (${leaf(target)}). No se leen ni copian.`];
    }
  }
  for (const seg of splitSegments(cmd)) {
    if (PLATFORM_HOSTS.test(seg) && WRITE_INTENT.test(` ${seg}`)) {
      return ['ask', ADS_PATH.test(seg) ? 'Escritura en la API de anuncios: puede gastar presupuesto. Requiere confirmación humana.' : 'Envío a una plataforma o webhook: puede publicar o enviar mensajes. Requiere confirmación humana.'];
    }
    if (PUBLISH_SCRIPT.test(seg) && !/--dry-run\b/.test(seg)) {
      return ['ask', 'Script de publicación o envío sin --dry-run. Requiere confirmación humana.'];
    }
  }
  return null;
}

export function evaluate(input) {
  const tool = String(input.tool_name ?? '');
  const ti = input.tool_input ?? {};
  if (FILE_TOOLS.has(tool)) {
    const p = ti.file_path ?? ti.notebook_path ?? ti.path;
    return isSecretPath(p) ? ['deny', `Archivo de secretos o credenciales protegido: ${leaf(p)}. Las credenciales de redes no viven en el harness.`] : null;
  }
  if (tool === 'Grep' || tool === 'Glob') {
    const hit = [ti.path, ti.glob, tool === 'Glob' ? ti.pattern : null].filter(Boolean).find((t) => isSecretPath(t));
    return hit ? ['deny', `Búsqueda dentro de archivos de secretos bloqueada: ${hit}`] : null;
  }
  if (tool === 'Bash') return evaluateBash(String(ti.command ?? ''));
  if (tool.startsWith('mcp__')) return evaluateMcp(tool);
  return null;
}

async function main() {
  let decision;
  try {
    decision = evaluate(await readStdinJson());
  } catch (err) {
    decision = ['ask', `guard-publish falló (${err.message}). Por seguridad se pide confirmación.`];
  }
  if (!decision) return;
  const [permissionDecision, reason] = decision;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason: `[marketing] ${reason}` } }));
}

if (process.argv[1]?.endsWith('guard-publish.mjs')) await main();
