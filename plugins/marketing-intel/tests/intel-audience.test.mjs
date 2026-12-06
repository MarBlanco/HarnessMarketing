import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { audienceReport, classify, loadMessages, parseMessages, scrub, upsertMessages } from '../lib/audience.mjs';
import { validate } from '../lib/validate.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(join(here, '..', 'schemas', 'audience-message.schema.json'), 'utf8'));
const bin = join(here, '..', 'bin', 'intel.mjs');
const H = 'platform,post_id,kind,date,text';
const csv = (...rows) => `${H}\n${rows.join('\n')}\n`;
const row = (t, post = 'R1', kind = 'comentario', date = '2026-11-05') => `instagram,${post},${kind},${date},"${t}"`;

test('depuración: quita correos, teléfonos, enlaces y menciones y dice cuántos', () => {
  const s = scrub('Escribime a ana@mail.com o al +54 9 11 5555-1234, mirá https://x.co/a @pedro.g gracias');
  assert.equal(s.text, 'Escribime a [correo] o al [telefono], mirá [enlace] [usuario] gracias');
  assert.deepEqual(s.removed, { email: 1, telefono: 1, enlace: 1, mencion: 1 });
  assert.equal(scrub('x'.repeat(500)).text.length, 300);
});

test('clasificación: consultas, objeciones, intención y queja con tildes y jerga', () => {
  assert.deepEqual(classify('¿Cuánto sale el set grande?').categories, ['precio']);
  assert.ok(classify('Me parece carísimo para lo que es').categories.includes('objecion_de_precio'));
  assert.ok(classify('¿Es seguro? Me da miedo que sea una estafa').categories.includes('objecion_de_confianza'));
  assert.ok(classify('Lo quiero! ¿cómo compro?').categories.includes('intencion_de_compra'));
  assert.ok(classify('Nunca me llegó el pedido, pésimo').categories.includes('queja'));
  assert.deepEqual(classify('🔥🔥').categories, []);
  assert.equal(classify('hola?').isQuestion, true);
});

test('importación: rechaza autor, plataforma, tipo, fecha y texto vacío; deduplica y no guarda al autor', () => {
  assert.match(parseMessages(`${H},author\ninstagram,R1,comentario,2026-11-05,hola,pepe\n`).errors[0], /autor/);
  assert.match(parseMessages('a,b\n1,2\n').errors[0], /faltan columnas/);
  const bad = parseMessages(csv(row('ok', 'R1', 'comentario', 'nunca'), `youtube,R1,comentario,2026-11-05,"x"`, `instagram,R1,otro,2026-11-05,"x"`, `instagram,R1,comentario,2026-11-05,""`));
  assert.equal(bad.errors.length, 4);
  const good = parseMessages(csv(row('¿Cuánto sale? escribime a a@b.co'), row('¿cuánto sale? escribime a a@b.co')));
  assert.equal(good.messages.length, 2);
  assert.equal(good.messages[0].id, good.messages[1].id);
  assert.deepEqual(validate(schema, good.messages[0]), []);
  assert.ok(!good.messages[0].text.includes('@'));
  assert.equal(good.messages[0].postId, 'instagram:R1');
});

test('informe: patrones con mínimo de menciones, por pieza, y oportunidades como hipótesis a revisar', () => {
  const msgs = parseMessages(csv(
    row('¿Cuánto sale?', 'R1'), row('precio por favor', 'R1'), row('¿cuanto cuesta?', 'R2'), row('Es muy caro', 'R1'),
    row('Lo quiero, ¿cómo compro?', 'R2'), row('hermoso', 'R2'), row('♥', 'R2'),
  )).messages;
  const r = audienceReport(msgs);
  assert.equal(r.mensajes, 7);
  const precio = r.porCategoria.find((c) => c.categoria === 'precio');
  assert.equal(precio.menciones, 3);
  assert.equal(precio.alcanza, true);
  assert.equal(precio.piezasDistintas, 2);
  assert.equal(r.porCategoria.find((c) => c.categoria === 'objecion_de_precio').alcanza, false);
  assert.equal(r.sinClasificar, 1);
  assert.ok(r.oportunidades.every((o) => o.estado === 'hipotesis' && o.requiereRevisionHumana === true));
  assert.ok(r.oportunidades.some((o) => o.tema === 'precio'));
  assert.ok(!r.oportunidades.some((o) => o.tema === 'objecion_de_precio'));
  assert.match(r.avisos.join(' '), /solo 7 mensajes/);
  assert.equal(r.porPieza.find((p) => p.pieza === 'instagram:R2').intencionDeCompra, 1);
});

test('almacenamiento por cliente, sin duplicar, y rechaza clientes inválidos', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-aud-'));
  const { messages } = parseMessages(csv(row('¿Cuánto sale?'), row('Envían a Córdoba?')));
  assert.deepEqual(upsertMessages(root, 'demo', messages), { added: 2, duplicados: 0, total: 2 });
  assert.equal(upsertMessages(root, 'demo', messages).added, 0);
  assert.equal(loadMessages(root, 'demo').length, 2);
  assert.equal(loadMessages(root, 'otro').length, 0);
  assert.throws(() => loadMessages(root, '../x'), /inválido/);
  rmSync(root, { recursive: true, force: true });
});

test('CLI: audience-import y audience-report', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-audcli-'));
  const f = join(root, 'm.csv');
  writeFileSync(f, csv(row('¿Cuánto sale?'), row('precio?'), row('¿cuánto vale?')));
  const run = (...a) => spawnSync('node', [bin, ...a, '--tenant', 'demo', '--root', root], { encoding: 'utf8' });
  assert.equal(JSON.parse(run('audience-import', f).stdout).added, 3);
  const rep = JSON.parse(run('audience-report').stdout);
  assert.equal(rep.porCategoria[0].categoria, 'precio');
  assert.equal(JSON.parse(run('audience-report', '--since', '2027-01-01').stdout).mensajes, 0);
  rmSync(root, { recursive: true, force: true });
});
