// marketing-intel · inteligencia de negocio de un cliente: productos, campañas, ventas y rentabilidad, unidos a la atribución social.
// Todo lo carga la persona (planillas del cliente); nada se estima. Los clientes finales se identifican solo con un código opaco: nunca nombre, correo ni teléfono.
// Límites que acompañan a cada informe: el margen es bruto (precio menos costo unitario, sin costos fijos, impuestos ni comisiones); la atribución a una campaña usa solo
// conversaciones con origen confirmado o declarado; las monedas nunca se suman entre sí.
import { join } from 'node:path';
import { parseCsv } from './adapters/manual.mjs';
import { median } from './model.mjs';
import { readJsonl, TENANT_ID, toJsonl, writeAtomic } from './library.mjs';

export const KINDS = ['products', 'campaigns', 'campaign-posts', 'sales'];
export const COLUMNS = {
  products: ['sku', 'name', 'price', 'unit_cost', 'currency'],
  campaigns: ['campaign_id', 'name', 'start', 'end', 'spend', 'currency', 'objective'],
  'campaign-posts': ['campaign_id', 'post_id'],
  sales: ['sale_ref', 'date', 'sku', 'qty', 'amount', 'currency', 'lead_ref', 'customer_ref'],
};
const OPAQUE = /^[A-Za-z0-9_-]{2,40}$/;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const POST = /^(instagram|tiktok):[\w.-]{2,80}$/;
const round2 = (n) => Math.round(n * 100) / 100;
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
const iso = (v) => {
  const t = Date.parse(String(v ?? '').trim());
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};
// «12.500,50» → 12500.5; «12500.5» → 12500.5; «1.500» sin coma es 1,5 (punto decimal), por eso se exige coma para usar punto de miles.
export function money(v) {
  const s = String(v ?? '').trim();
  if (s === '') return null;
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Number.isFinite(n) && n >= 0 ? n : Number.NaN;
}
const cur = (v) => (/^[A-Za-z]{3}$/.test(String(v ?? '').trim()) ? String(v).trim().toUpperCase() : null);

const ROW = {
  products: (r, l) => {
    if (!/^[A-Za-z0-9._-]{1,40}$/.test(r.sku)) return { error: `fila ${l}: sku inválido (letras, números, punto, guion)` };
    const price = money(r.price);
    const cost = money(r.unit_cost);
    if (price === null || Number.isNaN(price) || Number.isNaN(cost)) return { error: `fila ${l}: price y unit_cost deben ser números no negativos` };
    if (!cur(r.currency)) return { error: `fila ${l}: currency de 3 letras (p. ej. ARS)` };
    return { row: { sku: r.sku, name: r.name.slice(0, 80), price, unitCost: cost, currency: cur(r.currency) } };
  },
  campaigns: (r, l) => {
    if (!/^[A-Za-z0-9_-]{2,40}$/.test(r.campaign_id)) return { error: `fila ${l}: campaign_id inválido` };
    const start = iso(r.start);
    const end = iso(r.end);
    const spend = money(r.spend);
    if (!start || !end || Date.parse(end) < Date.parse(start)) return { error: `fila ${l}: start y end deben ser fechas válidas y end no puede ser anterior` };
    if (Number.isNaN(spend) || (spend !== null && !cur(r.currency))) return { error: `fila ${l}: spend debe ser un número no negativo y llevar currency` };
    return { row: { campaignId: r.campaign_id, name: r.name.slice(0, 80), start, end, spend, currency: spend === null ? null : cur(r.currency), objective: r.objective.slice(0, 80) || null } };
  },
  'campaign-posts': (r, l) => {
    if (!/^[A-Za-z0-9_-]{2,40}$/.test(r.campaign_id)) return { error: `fila ${l}: campaign_id inválido` };
    if (!POST.test(r.post_id)) return { error: `fila ${l}: post_id debe ser plataforma:id` };
    return { row: { campaignId: r.campaign_id, postId: r.post_id } };
  },
  sales: (r, l) => {
    if (!OPAQUE.test(r.sale_ref)) return { error: `fila ${l}: sale_ref debe ser un código opaco` };
    const date = iso(r.date);
    const qty = Number(r.qty || 1);
    const amount = money(r.amount);
    if (!date) return { error: `fila ${l}: date inválida` };
    if (!Number.isInteger(qty) || qty < 1) return { error: `fila ${l}: qty debe ser un entero positivo` };
    if (amount === null || Number.isNaN(amount) || !cur(r.currency)) return { error: `fila ${l}: amount y currency son obligatorios y válidos` };
    for (const k of ['lead_ref', 'customer_ref']) {
      if (r[k] && (!OPAQUE.test(r[k]) || EMAIL.test(r[k]))) return { error: `fila ${l}: ${k} debe ser un código opaco, nunca un nombre, correo o teléfono` };
    }
    if (!r.sku) return { error: `fila ${l}: falta sku` };
    return { row: { saleRef: r.sale_ref, date, sku: r.sku, qty, amount, currency: cur(r.currency), leadRef: r.lead_ref || null, customerRef: r.customer_ref || null } };
  },
};
const KEY = { products: (x) => x.sku, campaigns: (x) => x.campaignId, 'campaign-posts': (x) => `${x.campaignId}|${x.postId}`, sales: (x) => x.saleRef };

export function parseBusiness(kind, csv) {
  if (!ROW[kind]) return { rows: [], errors: [`tipo desconocido: ${kind} (${KINDS.join(', ')})`] };
  const rows = [];
  const errors = [];
  const table = parseCsv(csv);
  const header = (table.shift() ?? []).map((h) => h.trim().toLowerCase());
  const required = { products: ['sku', 'price', 'unit_cost', 'currency'], campaigns: ['campaign_id', 'start', 'end'], 'campaign-posts': COLUMNS['campaign-posts'], sales: ['sale_ref', 'date', 'sku', 'amount', 'currency'] }[kind];
  const missing = required.filter((c) => !header.includes(c));
  if (missing.length) return { rows, errors: [`faltan columnas obligatorias: ${missing.join(', ')}`] };
  const personal = header.filter((h) => /^(nombre|name_cliente|cliente|customer_name|email|correo|telefono|phone|tel)$/.test(h));
  if (kind === 'sales' && personal.length) return { rows, errors: [`el archivo trae columnas de datos personales (${personal.join(', ')}): quitalas, los clientes se identifican con un código opaco`] };
  table.forEach((cells, i) => {
    const rec = Object.fromEntries(header.map((h, j) => [h, (cells[j] ?? '').trim()]));
    const out = ROW[kind](rec, i + 2);
    if (out.error) errors.push(out.error);
    else rows.push(out.row);
  });
  return { rows, errors };
}

const file = (root, tenant, kind) => {
  if (!TENANT_ID.test(String(tenant))) throw new Error(`identificador de cliente inválido: ${tenant}`);
  return join(root, 'tenants', tenant, 'business', `${kind}.jsonl`);
};
export const loadBusiness = (root, tenant, kind) => readJsonl(file(root, tenant, kind));
export function upsertBusiness(root, tenant, kind, rows) {
  const cur0 = new Map(loadBusiness(root, tenant, kind).map((x) => [KEY[kind](x), x]));
  let added = 0;
  for (const r of rows) { if (!cur0.has(KEY[kind](r))) added += 1; cur0.set(KEY[kind](r), r); }
  writeAtomic(file(root, tenant, kind), toJsonl([...cur0.values()]));
  return { added, updated: rows.length - added, total: cur0.size };
}

const byCurrency = (list, f) => list.reduce((o, x) => ({ ...o, [x.currency]: round2((o[x.currency] ?? 0) + f(x)) }), {});

// Informe. data = { products, campaigns, campaignPosts, sales, leads }; leads son los de la atribución (con origen). Rango opcional por fecha de venta.
export function businessReport(data, { since, until } = {}) {
  const inRange = (d) => (!since || Date.parse(d) >= Date.parse(since)) && (!until || Date.parse(d) <= Date.parse(`${until}T23:59:59.999Z`));
  const sales = data.sales.filter((s) => inRange(s.date));
  const productBySku = new Map(data.products.map((p) => [p.sku, p]));
  const leadByRef = new Map((data.leads ?? []).map((l) => [l.leadRef, l]));
  const avisos = ['el margen es bruto: precio menos costo unitario cargado; no incluye costos fijos, impuestos, comisiones ni devoluciones', 'las monedas no se suman ni se convierten'];
  const unknown = [...new Set(sales.filter((s) => !productBySku.has(s.sku)).map((s) => s.sku))];
  if (unknown.length) avisos.push(`ventas con sku sin producto cargado (${unknown.slice(0, 5).join(', ')}): sin costo no hay margen para ellas`);
  const mismatch = sales.filter((s) => productBySku.has(s.sku) && productBySku.get(s.sku).currency !== s.currency).length;
  if (mismatch) avisos.push(`${mismatch} venta(s) con moneda distinta a la del producto: no se calcula su margen`);
  const costed = (s) => productBySku.has(s.sku) && productBySku.get(s.sku).currency === s.currency;
  const cogs = (s) => productBySku.get(s.sku).unitCost * s.qty;

  const productos = data.products.map((p) => {
    const ss = sales.filter((s) => s.sku === p.sku && costed(s));
    const revenue = ss.reduce((n, s) => n + s.amount, 0);
    const cost = ss.reduce((n, s) => n + cogs(s), 0);
    return { sku: p.sku, nombre: p.name, moneda: p.currency, unidades: ss.reduce((n, s) => n + s.qty, 0), ingresos: round2(revenue), costoDeLoVendido: round2(cost), margenBruto: round2(revenue - cost), margenPct: pct(revenue - cost, revenue), margenUnitarioLista: round2(p.price - p.unitCost) };
  }).filter((p) => p.unidades > 0).sort((a, b) => b.margenBruto - a.margenBruto);

  const postsOf = (cid) => new Set(data.campaignPosts.filter((c) => c.campaignId === cid).map((c) => c.postId));
  const campanias = data.campaigns.map((c) => {
    const posts = postsOf(c.campaignId);
    const attributed = sales.filter((s) => {
      const l = s.leadRef ? leadByRef.get(s.leadRef) : null;
      return l && l.origin?.postId && posts.has(l.origin.postId) && ['codigo', 'utm', 'pregunta'].includes(l.origin.via);
    });
    const inferred = sales.filter((s) => { const l = s.leadRef ? leadByRef.get(s.leadRef) : null; return l?.origin?.via === 'inferido' && posts.has(l.origin.postId); }).length;
    const costedSales = attributed.filter(costed);
    const rev = byCurrency(attributed, (s) => s.amount);
    const margin = costedSales.reduce((o, s) => ({ ...o, [s.currency]: round2((o[s.currency] ?? 0) + s.amount - cogs(s)) }), {});
    const roi = c.spend !== null && c.currency && margin[c.currency] !== undefined ? pct(margin[c.currency] - c.spend, c.spend) : null;
    return { campania: c.campaignId, nombre: c.name, piezas: posts.size, gasto: c.spend === null ? null : { [c.currency]: c.spend }, ventasAtribuidas: attributed.length, ventasInferidasExcluidas: inferred, ingresosAtribuidos: rev, margenBrutoAtribuido: margin, retornoSobreGastoPct: roi, nota: c.spend === null ? 'sin gasto cargado: no se calcula el retorno' : posts.size === 0 ? 'sin piezas asociadas: no hay atribución posible' : attributed.length < 5 ? 'menos de 5 ventas atribuidas: orientativo' : null };
  });

  const withCustomer = sales.filter((s) => s.customerRef);
  const perCustomer = new Map();
  for (const s of withCustomer) perCustomer.set(s.customerRef, (perCustomer.get(s.customerRef) ?? 0) + 1);
  const repeaters = [...perCustomer.values()].filter((n) => n >= 2).length;
  const tickets = {};
  for (const s of sales) (tickets[s.currency] ??= []).push(s.amount);
  const linked = sales.filter((s) => s.leadRef && leadByRef.has(s.leadRef)).length;
  const clientes = {
    ventas: sales.length, conCodigoDeCliente: withCustomer.length, clientesDistintos: perCustomer.size, recompraPct: pct(repeaters, perCustomer.size),
    ticketMedianoPorMoneda: Object.fromEntries(Object.entries(tickets).map(([k, v]) => [k, round2(median(v))])),
    ventasConConversacionAtribuidaPct: pct(linked, sales.length),
  };
  if (withCustomer.length < sales.length) avisos.push(`${sales.length - withCustomer.length} venta(s) sin código de cliente: la recompra se calcula solo con las que lo tienen`);
  if (sales.length < 20) avisos.push(`solo ${sales.length} ventas en el período: las tasas no son concluyentes`);
  if (sales.length && linked / sales.length < 0.5) avisos.push('menos de la mitad de las ventas se vincula a una conversación atribuida: lo atribuido a campañas es una parte de lo vendido, no el total');
  return { periodo: { desde: since ?? null, hasta: until ?? null }, ventas: sales.length, ingresosPorMoneda: byCurrency(sales, (s) => s.amount), productos, campanias, clientes, avisos };
}
