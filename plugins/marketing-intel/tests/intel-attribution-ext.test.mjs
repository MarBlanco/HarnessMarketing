import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { funnel, funnelBy, parseLeads, stageRates, COLUMNS } from '../lib/attribution.mjs';
import { parseOwnPosts, COLUMNS as OWN } from '../lib/own.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const bin = join(here, '..', 'bin', 'intel.mjs');
const H = COLUMNS.join(',');
// lead_ref,platform,channel,origin_post_id,origin_via,first_contact_at,first_response_at,qualified_at,offer_at,won_at,lost_at,lost_reason,amount,currency
const lead = (ref, o = {}) => `${ref},${o.platform ?? 'instagram'},dm,${o.post ?? ''},${o.via ?? (o.post ? 'codigo' : 'sin_origen')},${o.c ?? '2026-11-02T10:00:00Z'},${o.r ?? ''},${o.q ?? ''},${o.o ?? ''},${o.w ?? ''},${o.l ?? ''},${o.reason ?? ''},${o.amount ?? ''},${o.cur ?? ''}`;
const leads = (...r) => parseLeads(`${H}\n${r.join('\n')}\n`).leads;
const O = OWN.join(',');
const own = (id, format, pillar) => `instagram,${id},,${format},2026-11-01,2026-11-20,5000,1000,900,50,5,20,30,5,40,4,3,,40,30,30,${pillar},pregunta,`;

test('tasas por etapa: cada paso trae su base y los motivos de pérdida se normalizan', () => {
  const ls = leads(
    lead('L-1', { r: '2026-11-02T10:30:00Z', q: '2026-11-02T11:00:00Z', o: '2026-11-03T10:00:00Z', w: '2026-11-05T10:00:00Z', amount: '1000', cur: 'ARS' }),
    lead('L-2', { r: '2026-11-02T10:30:00Z', l: '2026-11-04T10:00:00Z', reason: 'Por el precio' }),
    lead('L-3', { r: '2026-11-02T12:00:00Z', l: '2026-11-04T10:00:00Z', reason: 'precio' }),
    lead('L-4'),
  );
  const s = stageRates(ls);
  assert.deepEqual(s.pasos[0], { de: 'conversaciones', a: 'respondidas', base: 4, pasan: 3, tasaPct: 75 });
  assert.deepEqual(s.pasos[1], { de: 'respondidas', a: 'calificadas', base: 3, pasan: 1, tasaPct: 33.3 });
  assert.equal(s.motivosDePerdida[0].motivo, 'precio');
  assert.equal(s.motivosDePerdida[0].cantidad, 2);
  assert.equal(s.diasHastaCierreMediana, 3);
  assert.equal(funnel(ls).pasos.length, 4);
});

test('tasas: sin conversaciones no hay división por cero y el cierre sin ganadas queda nulo', () => {
  const s = stageRates([]);
  assert.equal(s.pasos[0].tasaPct, null);
  assert.equal(s.diasHastaCierreMediana, null);
});

test('por grupo: formato y pilar salen de la pieza de origen; sin pieza o sin cargar se rotula aparte', () => {
  const posts = parseOwnPosts(`${O}\n${own('R1', 'reel', 'producto')}\n${own('C1', 'carrusel', 'educativo')}\n`).posts;
  const ls = leads(
    lead('L-1', { post: 'instagram:R1', w: '2026-11-05T10:00:00Z', amount: '100', cur: 'ARS' }),
    lead('L-2', { post: 'instagram:R1' }),
    lead('L-3', { post: 'instagram:C1' }),
    lead('L-4', { post: 'instagram:ZZ9' }),
    lead('L-5'),
  );
  const f = Object.fromEntries(funnelBy(ls, posts, 'formato').map((g) => [g.grupo, g]));
  assert.equal(f.reel.conversaciones, 2);
  assert.equal(f.reel.ganadas, 1);
  assert.deepEqual(f.reel.ingresos, { ARS: 100 });
  assert.equal(f.reel.alcanza, false);
  assert.equal(f.sin_pieza.conversaciones, 1);
  assert.equal(f.pieza_no_cargada.conversaciones, 1);
  assert.ok(funnelBy(ls, posts, 'pilar').some((g) => g.grupo === 'educativo'));
  assert.ok(funnelBy(ls, posts, 'plataforma').some((g) => g.grupo === 'instagram'));
  assert.ok(funnelBy(ls, posts, 'origen').some((g) => g.grupo === 'codigo'));
  assert.throws(() => funnelBy(ls, posts, 'x'), /--by/);
});

test('CLI: funnel --by respeta --since', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-by-'));
  const f = join(root, 'l.csv');
  writeFileSync(f, `${H}\n${lead('L-1', { c: '2026-10-01T10:00:00Z' })}\n${lead('L-2', { c: '2026-11-10T10:00:00Z' })}\n`);
  const run = (...a) => spawnSync('node', [bin, ...a, '--tenant', 'demo', '--root', root], { encoding: 'utf8' });
  assert.equal(run('leads-import', f).status, 0);
  const all = JSON.parse(run('funnel', '--by', 'plataforma').stdout);
  assert.equal(all[0].conversaciones, 2);
  const since = JSON.parse(run('funnel', '--by', 'plataforma', '--since', '2026-11-01').stdout);
  assert.equal(since[0].conversaciones, 1);
  rmSync(root, { recursive: true, force: true });
});
