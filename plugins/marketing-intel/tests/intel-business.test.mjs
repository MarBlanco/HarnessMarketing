import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { businessReport, loadBusiness, money, parseBusiness, upsertBusiness } from '../lib/business.mjs';
import { parseLeads, COLUMNS as LC } from '../lib/attribution.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const bin = join(here, '..', 'bin', 'intel.mjs');
const P = 'sku,name,price,unit_cost,currency\nCAJA1,Caja grande,"12.000,00","7.000,00",ARS\nSET2,Set chico,5000,3000,ARS\n';
const S = (...r) => `sale_ref,date,sku,qty,amount,currency,lead_ref,customer_ref\n${r.join('\n')}\n`;
const C = 'campaign_id,name,start,end,spend,currency,objective\nNOV1,Campaña noviembre,2026-11-01,2026-11-30,10000,ARS,ventas\nNOV2,Sin gasto,2026-11-01,2026-11-30,,,\n';
const CP = 'campaign_id,post_id\nNOV1,instagram:R1\n';
const LH = LC.join(',');
const lead = (ref, via, post) => `${ref},instagram,dm,${post},${via},2026-11-02T10:00:00Z,,,,,,,,`;
const leads = parseLeads(`${LH}\n${lead('L-1', 'codigo', 'instagram:R1')}\n${lead('L-2', 'pregunta', 'instagram:R1')}\n${lead('L-3', 'inferido', 'instagram:R1')}\n${lead('L-4', 'codigo', 'instagram:OTRA')}\n`).leads;
const data = (sales) => ({ products: parseBusiness('products', P).rows, campaigns: parseBusiness('campaigns', C).rows, campaignPosts: parseBusiness('campaign-posts', CP).rows, sales: parseBusiness('sales', sales).rows, leads });

test('números: coma decimal con punto de miles, punto decimal simple y rechazo de lo inválido', () => {
  assert.equal(money('12.500,50'), 12500.5);
  assert.equal(money('12500.5'), 12500.5);
  assert.equal(money('1.5'), 1.5);
  assert.equal(money(''), null);
  assert.ok(Number.isNaN(money('abc')));
  assert.ok(Number.isNaN(money('-3')));
});

test('importación: valida cada planilla con número de fila y rechaza datos personales de clientes', () => {
  assert.equal(parseBusiness('products', P).rows.length, 2);
  assert.match(parseBusiness('products', 'sku,price,unit_cost,currency\nA,x,1,ARS\n').errors[0], /fila 2.*números/);
  assert.match(parseBusiness('campaigns', 'campaign_id,start,end,spend,currency\nA1,2026-11-10,2026-11-01,5,ARS\n').errors[0], /end no puede ser anterior/);
  assert.match(parseBusiness('campaigns', 'campaign_id,start,end,spend\nA1,2026-11-01,2026-11-10,5\n').errors[0], /currency/);
  assert.match(parseBusiness('campaign-posts', 'campaign_id,post_id\nA1,youtube:x\n').errors[0], /plataforma:id/);
  assert.match(parseBusiness('sales', 'sale_ref,date,sku,amount,currency,email\nV1,2026-11-05,A,100,ARS,a@b.co\n').errors[0], /datos personales/);
  assert.match(parseBusiness('sales', 'sale_ref,date,sku,amount,currency,customer_ref\nV1,2026-11-05,A,100,ARS,ana@mail.com\n').errors[0], /código opaco/);
  assert.match(parseBusiness('nada', 'x').errors[0], /desconocido/);
  assert.match(parseBusiness('sales', 'a,b\n1,2\n').errors[0], /faltan columnas/);
});

test('rentabilidad por producto: margen bruto con el costo cargado, sin sumar monedas y avisando el sku sin producto', () => {
  const r = businessReport(data(S('V1,2026-11-05,CAJA1,2,24000,ARS,,C-1', 'V2,2026-11-06,SET2,1,5000,ARS,,C-2', 'V3,2026-11-07,SKUX,1,900,ARS,,', 'V4,2026-11-08,CAJA1,1,100,USD,,')));
  const caja = r.productos.find((p) => p.sku === 'CAJA1');
  assert.equal(caja.unidades, 2);
  assert.equal(caja.margenBruto, 10000);
  assert.equal(caja.margenPct, 41.7);
  assert.deepEqual(r.ingresosPorMoneda, { ARS: 29900, USD: 100 });
  assert.match(r.avisos.join(' '), /sku sin producto cargado \(SKUX\)/);
  assert.match(r.avisos.join(' '), /moneda distinta/);
  assert.match(r.avisos.join(' '), /margen es bruto/);
});

test('campañas: atribuye solo con origen confirmado o declarado, excluye lo inferido y calcula el retorno sobre el gasto real', () => {
  const r = businessReport(data(S('V1,2026-11-05,CAJA1,1,12000,ARS,L-1,C-1', 'V2,2026-11-06,CAJA1,1,12000,ARS,L-2,C-2', 'V3,2026-11-07,CAJA1,1,12000,ARS,L-3,C-3', 'V4,2026-11-08,CAJA1,1,12000,ARS,L-4,C-4', 'V5,2026-11-09,SET2,1,5000,ARS,,C-5')));
  const c = r.campanias.find((x) => x.campania === 'NOV1');
  assert.equal(c.ventasAtribuidas, 2);
  assert.equal(c.ventasInferidasExcluidas, 1);
  assert.deepEqual(c.ingresosAtribuidos, { ARS: 24000 });
  assert.deepEqual(c.margenBrutoAtribuido, { ARS: 10000 });
  assert.equal(c.retornoSobreGastoPct, 0);
  assert.match(c.nota, /menos de 5 ventas/);
  const sin = r.campanias.find((x) => x.campania === 'NOV2');
  assert.equal(sin.retornoSobreGastoPct, null);
  assert.match(sin.nota, /sin gasto/);
});

test('clientes: recompra solo con código de cliente, ticket mediano por moneda y parte vinculada a la atribución', () => {
  const r = businessReport(data(S('V1,2026-11-05,CAJA1,1,12000,ARS,L-1,C-1', 'V2,2026-11-06,CAJA1,1,12000,ARS,,C-1', 'V3,2026-11-07,SET2,1,5000,ARS,,C-2', 'V4,2026-11-08,SET2,1,5000,ARS,,')));
  assert.equal(r.clientes.clientesDistintos, 2);
  assert.equal(r.clientes.recompraPct, 50);
  assert.equal(r.clientes.ticketMedianoPorMoneda.ARS, 8500);
  assert.equal(r.clientes.ventasConConversacionAtribuidaPct, 25);
  assert.match(r.avisos.join(' '), /sin código de cliente/);
  assert.match(r.avisos.join(' '), /menos de la mitad/);
  assert.match(r.avisos.join(' '), /solo 4 ventas/);
  assert.equal(businessReport(data(S('V1,2026-11-05,CAJA1,1,12000,ARS,,')), { since: '2026-12-01' }).ventas, 0);
});

test('almacenamiento: reemplaza por clave y aísla por cliente', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-biz-'));
  const rows = parseBusiness('products', P).rows;
  assert.deepEqual(upsertBusiness(root, 'demo', 'products', rows), { added: 2, updated: 0, total: 2 });
  assert.equal(upsertBusiness(root, 'demo', 'products', rows).updated, 2);
  assert.equal(loadBusiness(root, 'otro', 'products').length, 0);
  assert.throws(() => loadBusiness(root, '../x', 'products'), /inválido/);
  rmSync(root, { recursive: true, force: true });
});

test('CLI: business-import de las cuatro planillas y business-report', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-bizcli-'));
  const w = (n, t) => { const f = join(root, n); writeFileSync(f, t); return f; };
  const run = (...a) => spawnSync('node', [bin, ...a, '--tenant', 'demo', '--root', root], { encoding: 'utf8' });
  for (const [k, t] of [['products', P], ['campaigns', C], ['campaign-posts', CP], ['sales', S('V1,2026-11-05,CAJA1,1,12000,ARS,,C-1')]]) assert.equal(run('business-import', w(`${k}.csv`, t), '--kind', k).status, 0, k);
  assert.equal(run('business-import', w('x.csv', P), '--kind', 'otra').status, 1);
  const rep = JSON.parse(run('business-report').stdout);
  assert.equal(rep.ventas, 1);
  assert.equal(rep.productos[0].sku, 'CAJA1');
  rmSync(root, { recursive: true, force: true });
});

test('esquema: una venta importada cumple business-sale y no admite campos de datos personales', async () => {
  const { readFileSync } = await import('node:fs');
  const { validate } = await import('../lib/validate.mjs');
  const schema = JSON.parse(readFileSync(join(here, '..', 'schemas', 'business-sale.schema.json'), 'utf8'));
  const row = parseBusiness('sales', S('V1,2026-11-05,CAJA1,1,12000,ARS,L-1,C-1')).rows[0];
  assert.deepEqual(validate(schema, row), []);
  assert.notDeepEqual(validate(schema, { ...row, email: 'a@b.co' }), []);
});
