import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RULES, route } from '../hooks/router.mjs';
import { evaluate as isolation, tenantOf } from '../hooks/tenant-isolation.mjs';
import { scrub, startNotice } from '../hooks/continuity.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

test('router: toda skill sugerida existe en algún plugin', () => {
  for (const r of RULES) {
    const [plugin, skill] = r.skill.split(':');
    assert.ok(existsSync(join(repo, 'plugins', plugin, 'skills', skill, 'SKILL.md')), r.skill);
  }
});

test('router: cada plataforma prioritaria enruta a su skill; máximo 3 sugerencias', () => {
  const has = (p, s) => route(p).some((r) => r.skill.endsWith(`:${s}`));
  assert.ok(has('Armá un reel para Instagram', 'instagram-growth'));
  assert.ok(has('Guion para TikTok de 30 segundos', 'tiktok-growth'));
  assert.ok(has('Título y miniatura para YouTube', 'youtube-publishing-and-metadata'));
  assert.ok(has('Post para la página de Facebook', 'facebook-strategy'));
  assert.ok(has('Plantilla de WhatsApp para recordatorio', 'whatsapp-messages'));
  assert.ok(has('Cómo respondo a una objeción: es caro', 'handle-objection'));
  assert.ok(has('Sacá el ADN de la marca desde su web', 'brand-dna'));
  assert.ok(has('Proponeme ideas de campaña para el Día del Padre', 'campaign-concepts'));
  assert.equal(route('hola, ¿cómo estás?').length, 0);
  assert.ok(route('instagram tiktok youtube facebook whatsapp hashtags').length <= 3);
});

test('tenant-isolation: "..", "//" y mayúsculas no esquivan el bloqueo entre clientes', () => {
  for (const p of ['/r/tenants/examples/../beta/brand.json', '/r/tenants/acme/../beta/brand.json', '/r/tenants//beta/brand.json', 'E:\\p\\Tenants\\beta\\brand.json', 'TENANTS/beta/brand.json', 'tenants/./beta/brand.json']) {
    assert.equal(tenantOf(p), 'beta', p);
    assert.equal(isolation({ tool_name: 'Write', tool_input: { file_path: p } }, 'acme')?.[0], 'deny', p);
  }
  assert.equal(isolation({ tool_name: 'Write', tool_input: { file_path: '/r/tenants/acme/brand.json' } }, 'acme'), null);
  assert.equal(isolation({ tool_name: 'Write', tool_input: { file_path: '/r/tenants/beta/../acme/brand.json' } }, 'acme'), null);
  assert.equal(isolation({ tool_name: 'Write', tool_input: { file_path: 'tenants/beta/brand.json' }, cwd: '/r' }, 'acme')?.[0], 'deny');
});

test('tenant-isolation: no escribe en datos de otro cliente; ejemplos y esquema son comunes', () => {
  const w = (p) => ({ tool_name: 'Write', tool_input: { file_path: p } });
  assert.equal(tenantOf('C:\\x\\tenants\\empresa-logistica\\brand.json'), 'empresa-logistica');
  assert.equal(isolation(w('tenants/empresa-logistica/brand.json'), 'tienda-regalos')?.[0], 'deny');
  assert.equal(isolation(w('tenants/tienda-regalos/brand.json'), 'tienda-regalos'), null);
  assert.equal(isolation(w('tenants/examples/empresa-logistica.json'), 'tienda-regalos'), null);
  assert.equal(isolation(w('tenants/_schema/brand.schema.json'), 'tienda-regalos'), null);
  assert.equal(isolation(w('tenants/empresa-logistica/brand.json'), undefined), null);
  assert.equal(isolation({ tool_name: 'Read', tool_input: { file_path: 'tenants/empresa-logistica/brand.json' } }, 'tienda-regalos'), null);
  assert.equal(isolation(w('tenants/empresa-logistica/brand.json'), '../x'), null);
});

test('continuidad: oculta credenciales en el pedido guardado', () => {
  assert.ok(!scrub('usá el token sk-abcdef123456789 para publicar').includes('sk-abcdef'));
  assert.equal(typeof startNotice, 'function');
});

test('router: la venta por redes de punta a punta enruta a social-sales-flow', () => {
  const has = (p, s) => route(p).some((r) => r.skill.endsWith(`:${s}`));
  assert.ok(has('Quiero avanzar las ventas por redes de este cliente', 'social-sales-flow'));
  assert.ok(has('Hay que atender los leads que entraron hoy', 'social-sales-flow'));
  assert.ok(!has('Escribime un guion de reel para el lanzamiento', 'social-sales-flow'));
});

test('router: medición propia y atribución enrutan a sus skills de marketing-intel', () => {
  const has = (p, s) => route(p).some((r) => r.skill.endsWith(`:${s}`));
  assert.ok(has('Quiero ver qué reel rindió mejor este mes', 'own-performance'));
  assert.ok(has('Cargo las métricas de mi cuenta de TikTok', 'own-performance'));
  assert.ok(has('¿De qué pieza vino esta venta?', 'sales-attribution'));
  assert.ok(has('Armame el embudo de ventas social del mes', 'sales-attribution'));
  assert.ok(!has('Escribime un guion de reel para el lanzamiento', 'own-performance'));
  assert.ok(!has('Escribime un guion de reel para el lanzamiento', 'sales-attribution'));
});

test('router: el desarmado de video enruta a av-breakdown', () => {
  const has = (p, s) => route(p).some((r) => r.skill.endsWith(`:${s}`));
  assert.ok(has('Quiero ver los cortes por minuto de mis reels', 'av-breakdown'));
  assert.ok(has('Armame la biblioteca de patrones de este cliente', 'av-breakdown'));
  assert.ok(!has('Escribime un guion de reel para el lanzamiento', 'av-breakdown'));
});

test('router: la inteligencia de audiencia enruta a audience-insights', () => {
  const has = (p, s) => route(p).some((r) => r.skill.endsWith(`:${s}`));
  assert.ok(has('Quiero analizar los comentarios de la semana', 'audience-insights'));
  assert.ok(has('¿Qué preguntan los clientes en los comentarios?', 'audience-insights'));
  assert.ok(!has('Escribime un guion de reel para el lanzamiento', 'audience-insights'));
});

test('router: el radar de competidores sigue enrutando con las observaciones manuales', () => {
  const has = (p, s) => route(p).some((r) => r.skill.endsWith(`:${s}`));
  assert.ok(has('Armame el radar de competidores del cliente', 'competitor-radar'));
  assert.ok(has('Qué patrones de la competencia vemos en sus publicaciones', 'competitor-radar'));
});

test('router: el ciclo de aprendizaje enruta a learning-loop', () => {
  const has = (p, s) => route(p).some((r) => r.skill.endsWith(`:${s}`));
  assert.ok(has('Quiero registrar una hipótesis para la próxima tanda', 'learning-loop'));
  assert.ok(has('¿Qué aprendimos de las pruebas del mes?', 'learning-loop'));
  assert.ok(!has('Escribime un guion de reel para el lanzamiento', 'learning-loop'));
});

test('contratos nuevos: seguimiento, oferta, objeción y plataformas sumadas existen y se llaman como su formato', () => {
  for (const f of ['dm-follow-up', 'offer-quote', 'objection-reply', 'post-threads', 'post-x', 'post-linkedin', 'pin-pinterest', 'post-reddit']) {
    assert.ok(existsSync(join(repo, 'contracts', `${f}.yaml`)), f);
  }
});

test('referencias de plataforma: existen las cinco nuevas y el contrato apunta a su referencia', () => {
  const pairs = { 'post-threads': 'threads', 'post-x': 'x', 'post-linkedin': 'linkedin', 'pin-pinterest': 'pinterest', 'post-reddit': 'reddit' };
  for (const [c, r] of Object.entries(pairs)) {
    assert.ok(existsSync(join(repo, 'plugins', 'marketing-social', 'skills', 'post-writer', 'references', `${r}.md`)), r);
    assert.match(readFileSync(join(repo, 'contracts', `${c}.yaml`), 'utf8'), new RegExp(`references/${r}\\.md`));
  }
});

test('router: margen y retorno de campañas enruta a business-intel', () => {
  const has = (p, name) => route(p).some((r) => r.skill.endsWith(`:${name}`));
  assert.ok(has('¿Qué producto deja más margen este mes?', 'business-intel'));
  assert.ok(has('Quiero saber si se pagó la campaña de noviembre', 'business-intel'));
  assert.ok(!has('Escribime un guion de reel para el lanzamiento', 'business-intel'));
});

test('router: edición de video enruta a video-producer y el guion solo no', () => {
  const has = (p, s) => route(p).some((r) => r.skill.endsWith(`:${s}`));
  assert.ok(has('Editá estos clips y armame un reel profesional', 'video-producer'));
  assert.ok(has('Haceme un video con estas fotos del producto', 'video-producer'));
  assert.ok(has('Necesito subtítulos para el video de la campaña', 'video-producer'));
  assert.ok(has('Sacá cortes de este video largo de la charla', 'video-producer'));
  assert.ok(!has('Escribime un guion de reel para el lanzamiento', 'video-producer'));
  assert.ok(!has('Armame el calendario de contenido del mes', 'video-producer'));
});
