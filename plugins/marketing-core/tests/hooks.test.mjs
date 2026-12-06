import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluate as guard, evaluateBash, evaluateMcp } from '../hooks/guard-publish.mjs';
import { evaluate as claims, lintClaims } from '../hooks/claims-lint.mjs';
import { announce } from '../hooks/session-start.mjs';
import { isSecretPath, isTenantId } from '../hooks/lib.mjs';

const hooks = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'hooks');
const repo = resolve(hooks, '..', '..', '..');
const run = (script, stdin) => spawnSync(process.execPath, [join(hooks, script)], { input: stdin, encoding: 'utf8' });
const kind = (d) => (d ? d[0] : null);

test('secretos y credenciales de redes: se deniegan; los ejemplos no', () => {
  for (const p of ['.env', '.env.local', 'C:\\proyecto\\.env', 'tokens.json', 'client_secret.json', 'meta.credentials.json', 'id_rsa', 'cert.pem']) {
    assert.equal(isSecretPath(p), true, p);
  }
  for (const p of ['.env.example', 'brand.json', 'tenants/examples/tienda-regalos.json', 'token-guide.md']) assert.equal(isSecretPath(p), false, p);
  assert.equal(kind(guard({ tool_name: 'Read', tool_input: { file_path: 'x/.env' } })), 'deny');
  assert.equal(guard({ tool_name: 'Read', tool_input: { file_path: 'x/.env.example' } }), null);
  assert.equal(kind(guard({ tool_name: 'Grep', tool_input: { path: 'tokens.json' } })), 'deny');
  assert.equal(kind(guard({ tool_name: 'Bash', tool_input: { command: 'cat .env' } })), 'deny');
});

test('envío a plataformas y webhooks: pide confirmación; la lectura no', () => {
  const post = 'curl -X POST "https://graph.facebook.com/v21.0/123/media_publish" -d creation_id=1';
  assert.equal(kind(evaluateBash(post)), 'ask');
  assert.equal(kind(evaluateBash('curl -s https://graph.facebook.com/v21.0/me?fields=id')), null);
  assert.equal(kind(evaluateBash('curl --data @msg.json https://hooks.zapier.com/hooks/catch/1/abc')), 'ask');
  assert.equal(kind(evaluateBash('curl -X POST https://graph.facebook.com/v21.0/456/messages -H x -d @m.json')), 'ask');
  assert.equal(kind(evaluateBash('Invoke-RestMethod -Method Post -Uri https://open.tiktokapis.com/v2/post/publish/video/init/')), 'ask');
  assert.equal(kind(evaluateBash('curl https://example.com/index.html')), null);
});

test('gasto en anuncios: pide confirmación con motivo de gasto', () => {
  const d = evaluateBash('curl -X POST https://graph.facebook.com/v21.0/act_123/campaigns -d name=x');
  assert.equal(kind(d), 'ask');
  assert.match(d[1], /gastar presupuesto/);
});

test('scripts de publicación: piden confirmación salvo --dry-run', () => {
  assert.equal(kind(evaluateBash('node scripts/publish-post.mjs --client tienda-regalos')), 'ask');
  assert.equal(kind(evaluateBash('python3 tools/send_broadcast.py')), 'ask');
  assert.equal(evaluateBash('node scripts/publish-post.mjs --dry-run'), null);
  assert.equal(evaluateBash('node scripts/check-skills.mjs'), null);
});

test('herramientas MCP: las que escriben piden confirmación; las de lectura no', () => {
  for (const t of ['mcp__postiz__integrationSchedulePostTool', 'mcp__postiz__deletePostTool', 'mcp__postiz__generateImageTool', 'mcp__gmail__send_message', 'mcp__x__create_draft']) {
    assert.equal(kind(evaluateMcp(t)), 'ask', t);
  }
  for (const t of ['mcp__postiz__postsListTool', 'mcp__postiz__integrationList', 'mcp__gmail__get_message', 'mcp__gmail__search_threads', 'mcp__postiz__mediaStatusTool']) {
    assert.equal(evaluateMcp(t), null, t);
  }
  assert.equal(kind(guard({ tool_name: 'mcp__postiz__integrationSchedulePostTool', tool_input: {} })), 'ask');
});

test('el hook falla cerrado: entrada inválida pide confirmación', () => {
  const r = run('guard-publish.mjs', 'esto no es json');
  assert.equal(r.status, 0);
  assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'ask');
});

test('el hook corre como proceso: deny con motivo', () => {
  const r = run('guard-publish.mjs', JSON.stringify({ tool_name: 'Read', tool_input: { file_path: '.env' } }));
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /^\[marketing\]/);
});

test('claims-lint: detecta promesas, cifras y urgencia sin fuente', () => {
  const text = ['Resultados garantizados para tu negocio', 'Vendé +300% más con nosotros', 'Solo hoy: últimas unidades', 'Una idea de regalo para mamá'].join('\n');
  const f = lintClaims(text);
  assert.deepEqual(f.map((x) => x.line), [1, 2, 3]);
});

test('claims-lint: una línea con fuente, dato del cliente o hipótesis queda cubierta', () => {
  const text = ['El 40% de las compras son regalos [fuente: informe interno 2026]', 'Envío en 48 hs [dato del cliente]', 'Creemos que +20% de clics [hipótesis]'].join('\n');
  assert.deepEqual(lintClaims(text), []);
});

test('claims-lint: solo textos de piezas; ignora docs, plugins y CLAUDE.md; nunca bloquea', () => {
  const content = 'Resultados garantizados';
  assert.match(claims({ tool_input: { file_path: 'piezas/post-1.md', content } }), /\[marketing M2\]/);
  assert.equal(claims({ tool_input: { file_path: 'plugins/x/skills/y/SKILL.md', content } }), null);
  assert.equal(claims({ tool_input: { file_path: 'CLAUDE.md', content } }), null);
  assert.equal(claims({ tool_input: { file_path: 'data.json', content } }), null);
  const r = run('claims-lint.mjs', JSON.stringify({ tool_input: { file_path: 'piezas/a.md', content } }));
  assert.equal(r.status, 0);
  assert.equal(JSON.parse(r.stdout).hookSpecificOutput.hookEventName, 'PostToolUse');
});

test('session-start: carga un cliente de ejemplo marcado como tal; rechaza ids inválidos', () => {
  const text = announce(repo, 'tienda-regalos');
  assert.match(text, /Tienda de Regalos \(ejemplo\) \(DATOS DE EJEMPLO\)/);
  assert.match(text, /con voseo/);
  assert.match(text, /aprobación humana/);
  const en = announce(repo, 'coffee-shop-us');
  assert.match(en, /idioma en-US/);
  assert.doesNotMatch(en, /voseo/);
  assert.match(announce(repo, '../etc'), /inválido/);
  assert.match(announce(repo, 'no-existe'), /no encontrado/);
  assert.match(announce(repo, undefined), /tienda-regalos \(ejemplo\)/);
  assert.equal(isTenantId('empresa-logistica'), true);
  assert.equal(isTenantId('A/b'), false);
});

test('secretos en Bash: sustitución, globs, comillas partidas, intérpretes y redirecciones se deniegan', () => {
  const dot = '.' + 'env';
  for (const c of ['echo `cat ' + dot + '`', 'echo $(<' + dot + ')', 'cat .e*', 'cat ' + dot + '*', 'cat .en?', "cat .e''nv", "cat '.e'nv", 'cat ' + dot + '>/dev/stdout', `python3 -c "print(open('${dot}').read())"`, `node -e "require('fs').readFileSync('${dot}')"`, 'git show HEAD:' + dot, 'type C:\\proy\\' + dot + '.local', 'cat id_rsa']) {
    assert.equal(kind(evaluateBash(c)), 'deny', c);
  }
  for (const c of ['cat ' + dot + '.example', 'node -e "console.log(process.env.HOME)"', 'node scripts/check-skills.mjs', 'git status']) assert.equal(evaluateBash(c), null, c);
  for (const c of ['grep -r KEY .', 'tar czf - .']) assert.equal(kind(evaluateBash(c)), 'ask', c);
});

test('rutas con espacios y Unicode no rompen los hooks', () => {
  const r = run('guard-publish.mjs', JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'node "E:/Proyectos propios/Harness marketing/scripts/check-skills.mjs"' } }));
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

// ---- ventas sociales: sales-lint y lead-data-guard ----
import { evaluate as leadGuard, personalContacts } from '../hooks/lead-data-guard.mjs';
import { evaluate as salesLint, isOutreachPath, lintSales } from '../hooks/sales-lint.mjs';

test('sales-lint: solo mira borradores de venta, no otros textos', () => {
  assert.equal(isOutreachPath('tenants/acme/outreach/seguimiento.md'), true);
  assert.equal(isOutreachPath('C:\\x\\tenants\\acme\\sales\\dm.txt'), true);
  assert.equal(isOutreachPath('notas/secuencia-bienvenida.md'), true);
  assert.equal(isOutreachPath('docs/FASE-C.md'), false);
  assert.equal(isOutreachPath('tenants/acme/outreach/lista.csv'), false);
  assert.equal(salesLint({ tool_input: { file_path: 'README.md', content: 'sin baja' } }), null);
});

test('sales-lint: avisa baja ausente, contacto previo inventado, presión y origen dudoso', () => {
  const bad = 'Hola, como hablamos ayer, última oportunidad: 50% off. Usamos una lista comprada.';
  const why = lintSales(bad).map((f) => f.why).join(' | ');
  assert.match(why, /sin forma visible de decir que no/);
  assert.match(why, /contacto previo/);
  assert.match(why, /presión o culpa/);
  assert.match(why, /origen del contacto/);
  assert.match(why, /cifra o porcentaje sin fuente/);
  const msg = salesLint({ tool_input: { file_path: 'tenants/acme/outreach/a.md', content: bad } });
  assert.match(msg, /marketing ventas/);
  assert.match(msg, /outreach-reviewer/);
});

test('sales-lint: un mensaje con baja y datos etiquetados no tiene avisos; una edición parcial no exige la baja', () => {
  const ok = 'Hola Ana, vi tu consulta sobre el set de regalo. Cuesta $18.000 [dato del cliente]. Si no querés recibir más mensajes, avisame y no te escribo más.';
  assert.deepEqual(lintSales(ok), []);
  assert.equal(salesLint({ tool_input: { file_path: 'tenants/acme/outreach/a.md', content: ok } }), null);
  assert.equal(lintSales('Probá el set de regalo.', { whole: false }).length, 0);
  assert.equal(salesLint({ tool_input: { file_path: 'tenants/acme/outreach/a.md', new_string: 'Probá el set.' } }), null);
});

test('sales-lint: avisa datos personales pegados y nunca bloquea', () => {
  const t = 'Escribile a ana@gmail.com o al +54 9 11 5555 1234. Si no querés recibir más mensajes, avisame.';
  assert.match(lintSales(t).map((f) => f.why).join(' '), /dato\(s\) personal/);
  const r = run('sales-lint.mjs', JSON.stringify({ tool_name: 'Write', tool_input: { file_path: 'tenants/acme/outreach/a.md', content: t } }));
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.stdout, /permissionDecision/);
  assert.match(r.stdout, /PostToolUse/);
});

test('lead-data-guard: 5 o más contactos fuera de la carpeta del cliente piden confirmación', () => {
  const rows = Array.from({ length: 6 }, (_, i) => `lead${i}@gmail.com`).join('\n');
  const d = leadGuard({ tool_name: 'Write', tool_input: { file_path: 'docs/leads.md', content: rows } });
  assert.equal(kind(d), 'ask');
  assert.match(d[1], /tenants\/<cliente>\/leads/);
  assert.equal(leadGuard({ tool_name: 'Write', tool_input: { file_path: 'tenants/acme/leads/q4.csv', content: rows } }), null);
  assert.equal(leadGuard({ tool_name: 'Write', tool_input: { file_path: 'C:\\r\\tenants\\acme\\crm\\x.csv', content: rows } }), null);
  assert.equal(kind(leadGuard({ tool_name: 'Write', tool_input: { file_path: 'tenants/acme/leads/../../../out.csv', content: rows } })), 'ask');
});

test('lead-data-guard: pocos contactos, ejemplos y fechas no molestan', () => {
  assert.equal(leadGuard({ tool_name: 'Write', tool_input: { file_path: 'docs/a.md', content: 'ana@gmail.com y +54 11 5555 1234' } }), null);
  const ejemplos = Array.from({ length: 8 }, (_, i) => `u${i}@example.com`).join('\n');
  assert.equal(personalContacts(ejemplos), 0);
  assert.equal(personalContacts('2026-12-06 2026-12-07 2026/11/30 7000000000000000000'), 0);
  assert.equal(leadGuard({ tool_name: 'Read', tool_input: { file_path: 'x', content: 'a' } }), null);
  assert.equal(personalContacts(Array.from({ length: 5 }, (_, i) => `+54 9 11 5555 12${i}4`).join('\n')), 5);
});

test('lead-data-guard: sin entrada válida falla cerrado', () => {
  const r = run('lead-data-guard.mjs', '{no json');
  assert.match(r.stdout, /"ask"/);
});

test('claims-lint: «últimas unidades» al inicio de línea se detecta (el límite de palabra no cubre acentos)', () => {
  assert.match(lintClaims('Últimas unidades disponibles').map((f) => f.why).join(' '), /urgencia/);
  assert.match(lintClaims('quedan las últimas horas').map((f) => f.why).join(' '), /urgencia/);
});
