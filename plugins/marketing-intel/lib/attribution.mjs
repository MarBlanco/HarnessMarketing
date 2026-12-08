// marketing-intel · atribución de ventas: de qué pieza vino cada conversación y qué pasó con ella.
// Un registro por conversación, SIN datos personales (solo un código opaco, nunca nombre, correo ni teléfono).
// La atribución se rotula por cómo se supo el origen: código o UTM (confirmado), pregunta al cliente (declarado), o inferido.
// Se guarda en tenants/<id>/leads/attribution.jsonl (fuera de git).
import { join } from 'node:path';
import { parseCsv } from './adapters/manual.mjs';
import { readJsonl, TENANT_ID, toJsonl, writeAtomic } from './library.mjs';
import { median } from './model.mjs';

export const PLATFORMS = ['instagram', 'tiktok', 'whatsapp', 'otro'];
export const CHANNELS = ['dm', 'comentario', 'whatsapp', 'formulario', 'enlace'];
export const VIAS = ['codigo', 'utm', 'pregunta', 'inferido', 'sin_origen'];
export const CONFIRMADO = ['codigo', 'utm'];
export const COLUMNS = ['lead_ref', 'platform', 'channel', 'origin_post_id', 'origin_via', 'first_contact_at', 'first_response_at', 'qualified_at', 'offer_at', 'won_at', 'lost_at', 'lost_reason', 'amount', 'currency'];
const STAGES = ['first_contact_at', 'first_response_at', 'qualified_at', 'offer_at'];
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?<![\w.])\+?\d[\d\s().-]{7,18}\d(?![\w])/;
const iso = (v) => {
  const s = String(v ?? '').trim();
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isNaN(t) ? Number.NaN : new Date(t).toISOString();
};

function rowToLead(r, line) {
  const ref = String(r.lead_ref ?? '').trim();
  if (!/^[A-Za-z0-9_-]{2,40}$/.test(ref)) return { error: `fila ${line}: lead_ref debe ser un código opaco (letras, números, guion; sin espacios ni @)` };
  const platform = String(r.platform ?? '').trim().toLowerCase();
  if (!PLATFORMS.includes(platform)) return { error: `fila ${line}: platform «${r.platform || 'vacía'}» no válida (${PLATFORMS.join(', ')})` };
  const channel = String(r.channel ?? '').trim().toLowerCase();
  if (!CHANNELS.includes(channel)) return { error: `fila ${line}: channel «${r.channel || 'vacío'}» no válido (${CHANNELS.join(', ')})` };
  const via = String(r.origin_via ?? '').trim().toLowerCase() || 'sin_origen';
  if (!VIAS.includes(via)) return { error: `fila ${line}: origin_via «${r.origin_via}» no válido (${VIAS.join(', ')})` };
  const postId = String(r.origin_post_id ?? '').trim();
  if (via !== 'sin_origen' && !postId) return { error: `fila ${line}: origin_via ${via} exige origin_post_id` };
  if (postId && !/^(instagram|tiktok):[\w.-]{2,80}$/.test(postId)) return { error: `fila ${line}: origin_post_id debe ser plataforma:id, p. ej. instagram:ABC123 (el id de la pieza propia)` };
  const times = {};
  for (const col of [...STAGES, 'won_at', 'lost_at']) {
    const t = iso(r[col]);
    if (Number.isNaN(t)) return { error: `fila ${line}: ${col} no es una fecha válida` };
    if (t) times[col] = t;
  }
  if (!times.first_contact_at) return { error: `fila ${line}: first_contact_at es obligatoria` };
  if (times.won_at && times.lost_at) return { error: `fila ${line}: una conversación no puede estar ganada y perdida` };
  const order = [...STAGES, times.won_at ? 'won_at' : 'lost_at'].filter((c) => times[c]);
  for (let i = 1; i < order.length; i += 1) if (Date.parse(times[order[i]]) < Date.parse(times[order[i - 1]])) return { error: `fila ${line}: ${order[i]} es anterior a ${order[i - 1]}` };
  const lostReason = String(r.lost_reason ?? '').trim().slice(0, 120);
  if (lostReason && (EMAIL.test(lostReason) || PHONE.test(lostReason))) return { error: `fila ${line}: lost_reason no puede incluir correos ni teléfonos` };
  let value;
  if (String(r.amount ?? '').trim() !== '' || String(r.currency ?? '').trim() !== '') {
    const amount = Number(String(r.amount).replace(/\./g, '').replace(',', '.'));
    const currency = String(r.currency ?? '').trim().toUpperCase();
    if (!Number.isFinite(amount) || amount < 0 || !/^[A-Z]{3}$/.test(currency)) return { error: `fila ${line}: amount y currency (3 letras, p. ej. ARS) deben ir juntos y ser válidos` };
    if (!times.won_at) return { error: `fila ${line}: amount solo se registra en una conversación ganada` };
    value = { amount, currency };
  }
  return {
    lead: {
      leadRef: ref, platform, channel, origin: { postId: postId || null, via },
      firstContactAt: times.first_contact_at,
      ...(times.first_response_at ? { firstResponseAt: times.first_response_at } : {}), ...(times.qualified_at ? { qualifiedAt: times.qualified_at } : {}),
      ...(times.offer_at ? { offerAt: times.offer_at } : {}), ...(times.won_at ? { wonAt: times.won_at } : {}), ...(times.lost_at ? { lostAt: times.lost_at } : {}),
      ...(lostReason ? { lostReason } : {}), ...(value ? { value } : {}),
    },
  };
}

export function parseLeads(text) {
  const leads = [];
  const errors = [];
  const rows = parseCsv(text);
  const header = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
  const missing = ['lead_ref', 'platform', 'channel', 'first_contact_at'].filter((c) => !header.includes(c));
  if (missing.length) return { leads, errors: [`faltan columnas obligatorias: ${missing.join(', ')}`] };
  rows.forEach((cells, i) => {
    const rec = Object.fromEntries(header.map((h, j) => [h, (cells[j] ?? '').trim()]));
    const out = rowToLead(rec, i + 2);
    if (out.error) errors.push(out.error);
    else leads.push(out.lead);
  });
  return { leads, errors };
}

const leadsFile = (root, tenant) => {
  if (!TENANT_ID.test(String(tenant))) throw new Error(`identificador de cliente inválido: ${tenant}`);
  return join(root, 'tenants', tenant, 'leads', 'attribution.jsonl');
};
export const loadLeads = (root, tenant) => readJsonl(leadsFile(root, tenant));

// Una conversación avanza: se reemplaza por su código de lead.
export function upsertLeads(root, tenant, leads) {
  const current = new Map(loadLeads(root, tenant).map((l) => [l.leadRef, l]));
  let added = 0;
  let updated = 0;
  for (const l of leads) {
    if (current.has(l.leadRef)) updated += 1;
    else added += 1;
    current.set(l.leadRef, l);
  }
  writeAtomic(leadsFile(root, tenant), toJsonl([...current.values()]));
  return { added, updated, total: current.size };
}

const sumByCurrency = (leads) => {
  const out = {};
  for (const l of leads) if (l.value) out[l.value.currency] = Math.round(((out[l.value.currency] ?? 0) + l.value.amount) * 100) / 100;
  return out;
};
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

// Embudo y reparto por origen. Nunca suma monedas distintas y separa el origen confirmado del declarado y del inferido.
export function funnel(leads, posts = [], { since } = {}) {
  const list = since ? leads.filter((l) => Date.parse(l.firstContactAt) >= Date.parse(since)) : leads;
  const won = list.filter((l) => l.wonAt);
  const lost = list.filter((l) => l.lostAt);
  const responseMin = list.filter((l) => l.firstResponseAt).map((l) => (Date.parse(l.firstResponseAt) - Date.parse(l.firstContactAt)) / 60000);
  const byVia = Object.fromEntries(VIAS.map((v) => [v, { conversaciones: list.filter((l) => l.origin.via === v).length, ganadas: won.filter((l) => l.origin.via === v).length }]));
  const postById = new Map(posts.map((p) => [p.id, p]));
  const groups = new Map();
  for (const l of list.filter((x) => x.origin.postId)) {
    const k = l.origin.postId;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(l);
  }
  const byPost = [...groups.entries()].map(([pieza, ls]) => {
    const p = postById.get(pieza);
    const views = p?.metrics?.views?.value ?? null;
    return {
      pieza, formato: p?.format ?? null, pilar: p?.pillar ?? null, conversaciones: ls.length, ganadas: ls.filter((l) => l.wonAt).length, ingresos: sumByCurrency(ls.filter((l) => l.wonAt)),
      confirmadas: ls.filter((l) => CONFIRMADO.includes(l.origin.via)).length, conversacionesPor1000Vistas: views > 0 ? Math.round((ls.length / views) * 10000) / 10 : null,
    };
  }).sort((a, b) => b.ganadas - a.ganadas || b.conversaciones - a.conversaciones);
  const confirmadas = list.filter((l) => CONFIRMADO.includes(l.origin.via)).length;
  return {
    conversaciones: list.length, respondidas: list.filter((l) => l.firstResponseAt).length, calificadas: list.filter((l) => l.qualifiedAt).length, conOferta: list.filter((l) => l.offerAt).length,
    ganadas: won.length, perdidas: lost.length, abiertas: list.length - won.length - lost.length,
    tasaDeCierre: pct(won.length, list.length), medianaPrimeraRespuestaMin: responseMin.length ? Math.round(median(responseMin)) : null,
    ingresosGanados: sumByCurrency(won), origenConfirmadoPct: pct(confirmadas, list.length), porOrigen: byVia, porPieza: byPost, ...stageRates(list),
    avisos: [
      ...(list.length < 10 ? ['menos de 10 conversaciones: las tasas no son concluyentes'] : []),
      ...(list.length && confirmadas / list.length < 0.5 ? ['menos de la mitad de las conversaciones tiene origen confirmado (código o UTM): el reparto por pieza es orientativo'] : []),
      ...(list.some((l) => l.origin.via === 'inferido') ? ['hay origen inferido: no se presenta como dato'] : []),
    ],
  };
}

const REASON_STOP = new Set(['de', 'la', 'el', 'por', 'que', 'y']);
// Motivo de pérdida normalizado (minúsculas, sin tildes); lo vacío cuenta como «sin motivo».
const reasonKey = (r) => (r ? r.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter((w) => !REASON_STOP.has(w)).join(' ').trim() || 'sin motivo' : 'sin motivo');

// Conversión etapa a etapa, motivos de pérdida y días hasta el cierre. Cada tasa lleva su base para no leerla sin saber de cuántos casos sale.
export function stageRates(leads) {
  const n = leads.length;
  const c = { conversaciones: n, respondidas: leads.filter((l) => l.firstResponseAt).length, calificadas: leads.filter((l) => l.qualifiedAt).length, conOferta: leads.filter((l) => l.offerAt).length, ganadas: leads.filter((l) => l.wonAt).length };
  const steps = [['conversaciones', 'respondidas'], ['respondidas', 'calificadas'], ['calificadas', 'conOferta'], ['conOferta', 'ganadas']];
  const pasos = steps.map(([de, a]) => ({ de, a, base: c[de], pasan: c[a], tasaPct: pct(c[a], c[de]) }));
  const motivos = {};
  for (const l of leads.filter((x) => x.lostAt)) motivos[reasonKey(l.lostReason)] = (motivos[reasonKey(l.lostReason)] ?? 0) + 1;
  const days = leads.filter((l) => l.wonAt).map((l) => (Date.parse(l.wonAt) - Date.parse(l.firstContactAt)) / 86400000);
  return { pasos, motivosDePerdida: Object.entries(motivos).map(([motivo, cantidad]) => ({ motivo, cantidad })).sort((a, b) => b.cantidad - a.cantidad), diasHastaCierreMediana: days.length ? Math.round(median(days) * 10) / 10 : null };
}

// Embudo por grupo: formato o pilar de la pieza de origen, plataforma de la conversación o vía de origen. Un grupo con menos de 5 conversaciones no concluye.
export function funnelBy(leads, posts, by) {
  const postById = new Map(posts.map((p) => [p.id, p]));
  const keyOf = (l) => {
    const p = postById.get(l.origin.postId);
    if (by === 'plataforma') return l.platform;
    if (by === 'origen') return l.origin.via;
    if (!l.origin.postId) return 'sin_pieza';
    if (by === 'formato') return p?.format ?? 'pieza_no_cargada';
    if (by === 'pilar') return p?.pillar ?? 'sin_pilar';
    return null;
  };
  if (!['formato', 'pilar', 'plataforma', 'origen'].includes(by)) throw new Error('--by debe ser formato, pilar, plataforma u origen');
  const groups = new Map();
  for (const l of leads) {
    const k = keyOf(l);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(l);
  }
  return [...groups.entries()].map(([grupo, ls]) => {
    const won = ls.filter((l) => l.wonAt);
    return { grupo, conversaciones: ls.length, ganadas: won.length, tasaDeCierre: pct(won.length, ls.length), ingresos: sumByCurrency(won), alcanza: ls.length >= 5 };
  }).sort((a, b) => b.ganadas - a.ganadas || b.conversaciones - a.conversaciones);
}
