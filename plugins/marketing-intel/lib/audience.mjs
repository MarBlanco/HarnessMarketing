// marketing-intel · inteligencia de audiencia: qué preguntan, qué objetan y qué necesitan las personas en los comentarios y mensajes de la cuenta PROPIA.
// Entrada: CSV que la persona exporta o copia de sus propios comentarios y mensajes. Nunca se guarda quién escribió: no hay columna de autor.
// Antes de guardar, el texto se depura de correos, teléfonos, enlaces y menciones. La clasificación es por reglas simples (heurística) y se rotula así.
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { parseCsv } from './adapters/manual.mjs';
import { readJsonl, TENANT_ID, toJsonl, writeAtomic } from './library.mjs';

export const PLATFORMS = ['instagram', 'tiktok'];
export const KINDS = ['comentario', 'mensaje'];
export const COLUMNS = ['platform', 'post_id', 'kind', 'date', 'text'];
const MAX_TEXT = 300;

// Familias de señales. Cada una es una hipótesis de lectura, no un diagnóstico.
export const CATEGORIES = {
  precio: { grupo: 'consulta', re: /(cuanto (sale|cuesta|vale|es)|precio|costo|valor|tarifa|presupuesto|how much|price)/ },
  disponibilidad: { grupo: 'consulta', re: /(hay stock|tienen stock|disponible|disponibilidad|queda(n)?|todavia (hay|tienen)|available|in stock)/ },
  envio: { grupo: 'consulta', re: /(envio|envian|envias|despacho|despachan|llega|llegan|demora|delivery|shipping|retiro)/ },
  medios_de_pago: { grupo: 'consulta', re: /(medios? de pago|tarjeta|cuotas|transferencia|efectivo|mercado ?pago|payment)/ },
  ubicacion_horario: { grupo: 'consulta', re: /(donde (estan|queda|se encuentran)|direccion|ubicacion|horario|a que hora|abren|cierran|sucursal|location)/ },
  personalizacion: { grupo: 'necesidad', re: /(personaliz|a medida|con (mi )?nombre|con foto|custom|grabad)/ },
  intencion_de_compra: { grupo: 'necesidad', re: /(lo quiero|la quiero|los quiero|quiero (comprar|pedir|uno|una|este|esta)|me interesa|como (compro|pido|hago el pedido)|donde (compro|pido)|i want|interested)/ },
  pedido_de_info: { grupo: 'necesidad', re: /(mas info|informacion|mas datos|pasame (el )?(precio|info|datos)|por (privado|dm|interno)|te escribo|info por favor|dm\b)/ },
  objecion_de_precio: { grupo: 'objecion', re: /(muy caro|carisimo|esta caro|es caro|re caro|no me alcanza|demasiado (caro|costoso)|too expensive|salado)/ },
  objecion_de_confianza: { grupo: 'objecion', re: /(estafa|estafaron|es seguro|es confiable|confiable|de fiar|truchos?|fake|legit|scam|no se si (es )?real)/ },
  objecion_de_tiempo: { grupo: 'objecion', re: /(no llega a tiempo|tarda(n)? (mucho|demasiado)|demora(n)? (mucho|demasiado)|para (el )?(dia|cumple)|llegara a tiempo)/ },
  queja: { grupo: 'queja', re: /(pesimo|horrible|reclamo|nunca (llego|me llego|respondieron|contestaron)|no (me )?respondieron|no (me )?contestan|decepcion|mala atencion|me falto|vino roto|llego roto)/ },
  elogio: { grupo: 'elogio', re: /(hermos[oa]|genial|me encanta|lind[oa]s?|precios[oa]|amazing|love it|divin[oa]|espectacular|felicitaciones)/ },
};
const GROUPS = ['consulta', 'necesidad', 'objecion', 'queja', 'elogio'];
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const QUESTION = /[?¿]/;
const STOP = new Set(('de la el en y a que los las un una por con para es se no lo al del me te mi su si ya mas muy hay como pero este esta eso ese son fue ser tiene tienen the and for you your this that with are was have has not but can what how').split(' '));

// Quita lo que identifica a una persona: correos, teléfonos, enlaces y menciones. Devuelve el texto y qué se quitó.
export function scrub(text) {
  let t = String(text ?? '').replace(/\s+/g, ' ').trim();
  const removed = { email: 0, telefono: 0, enlace: 0, mencion: 0 };
  t = t.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, () => { removed.email += 1; return '[correo]'; });
  t = t.replace(/https?:\/\/\S+|www\.\S+/gi, () => { removed.enlace += 1; return '[enlace]'; });
  t = t.replace(/(?<![\w.])\+?\d[\d\s().-]{7,18}\d(?![\w])/g, () => { removed.telefono += 1; return '[telefono]'; });
  t = t.replace(/(^|\s)@[\w.]{2,30}/g, (_, sp) => { removed.mencion += 1; return `${sp}[usuario]`; });
  return { text: t.slice(0, MAX_TEXT), removed };
}

export function classify(text) {
  const n = norm(text);
  const cats = Object.entries(CATEGORIES).filter(([, c]) => c.re.test(n)).map(([k]) => k);
  const isQuestion = QUESTION.test(text);
  return { categories: cats, isQuestion };
}

const idOf = (platform, postId, kind, date, text) => createHash('sha256').update([platform, postId, kind, date, norm(text)].join('|')).digest('hex').slice(0, 16);

export function parseMessages(csv) {
  const messages = [];
  const errors = [];
  const rows = parseCsv(csv);
  const header = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
  const missing = ['platform', 'kind', 'date', 'text'].filter((c) => !header.includes(c));
  if (missing.length) return { messages, errors: [`faltan columnas obligatorias: ${missing.join(', ')}`] };
  if (header.includes('author') || header.includes('autor') || header.includes('user') || header.includes('usuario')) return { messages, errors: ['el archivo trae una columna de autor: quitala antes de importar; no se guarda quién escribió'] };
  rows.forEach((cells, i) => {
    const line = i + 2;
    const r = Object.fromEntries(header.map((h, j) => [h, (cells[j] ?? '').trim()]));
    const platform = r.platform.toLowerCase();
    const kind = r.kind.toLowerCase();
    const t = Date.parse(r.date);
    if (!PLATFORMS.includes(platform)) return void errors.push(`fila ${line}: platform «${r.platform || 'vacía'}» no válida (instagram o tiktok)`);
    if (!KINDS.includes(kind)) return void errors.push(`fila ${line}: kind «${r.kind || 'vacío'}» no válido (${KINDS.join(' o ')})`);
    if (Number.isNaN(t)) return void errors.push(`fila ${line}: date inválida`);
    if (!r.text) return void errors.push(`fila ${line}: text vacío`);
    const postId = r.post_id ? (r.post_id.includes(':') ? r.post_id : `${platform}:${r.post_id}`) : null;
    if (postId && !/^(instagram|tiktok):[\w.-]{2,80}$/.test(postId)) return void errors.push(`fila ${line}: post_id inválido`);
    const s = scrub(r.text);
    const c = classify(s.text);
    messages.push({ id: idOf(platform, postId, kind, new Date(t).toISOString().slice(0, 10), s.text), platform, postId, kind, date: new Date(t).toISOString(), text: s.text, categories: c.categories, isQuestion: c.isQuestion, basis: 'heuristica', scrubbed: s.removed });
  });
  return { messages, errors };
}

const file = (root, tenant) => {
  if (!TENANT_ID.test(String(tenant))) throw new Error(`identificador de cliente inválido: ${tenant}`);
  return join(root, 'tenants', tenant, 'intel', 'audience', 'messages.jsonl');
};
export const loadMessages = (root, tenant) => readJsonl(file(root, tenant));
export function upsertMessages(root, tenant, messages) {
  const cur = new Map(loadMessages(root, tenant).map((m) => [m.id, m]));
  let added = 0;
  for (const m of messages) { if (!cur.has(m.id)) added += 1; cur.set(m.id, m); }
  writeAtomic(file(root, tenant), toJsonl([...cur.values()]));
  return { added, duplicados: messages.length - added, total: cur.size };
}

const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const FORMAT_HINT = {
  precio: 'una pieza que muestre el rango de precios y de qué depende, con el precio en el comentario fijado',
  disponibilidad: 'una respuesta fija sobre stock y plazos, sin prometer lo que el cliente no confirmó',
  envio: 'una pieza con zonas, costos y tiempos de entrega verificados',
  medios_de_pago: 'una respuesta fija con los medios de pago y las cuotas vigentes',
  ubicacion_horario: 'una historia destacada con la dirección y el horario',
  personalizacion: 'una pieza que muestre el proceso de personalización paso a paso',
  intencion_de_compra: 'un llamado a la acción claro con un solo paso para pedir y un código de origen',
  pedido_de_info: 'una respuesta automática aprobada con la información base y cómo seguir por mensaje',
  objecion_de_precio: 'una pieza que explique qué incluye el precio, sin descuentos inventados',
  objecion_de_confianza: 'prueba real: reseñas de clientes con permiso, proceso, garantía verificable',
  objecion_de_tiempo: 'una pieza con plazos reales y cómo pedir con anticipación',
  queja: 'revisar el caso a mano antes de responder; no se contesta con plantillas',
  elogio: 'pedir permiso para reutilizar el comentario como prueba social',
};

// Informe: lo que se repite, no lo que se supone. Una categoría con menos de 3 menciones no se reporta como patrón.
export function audienceReport(messages, { minimo = 3 } = {}) {
  const total = messages.length;
  const cats = {};
  for (const m of messages) for (const c of m.categories) (cats[c] ??= []).push(m);
  const porCategoria = Object.entries(cats).map(([categoria, ms]) => ({
    categoria, grupo: CATEGORIES[categoria].grupo, menciones: ms.length, pctDeLosMensajes: pct(ms.length, total), piezasDistintas: new Set(ms.map((m) => m.postId).filter(Boolean)).size, alcanza: ms.length >= minimo,
    ejemplos: ms.slice(0, 2).map((m) => m.text),
  })).sort((a, b) => b.menciones - a.menciones);
  const porGrupo = Object.fromEntries(GROUPS.map((g) => [g, porCategoria.filter((c) => c.grupo === g).reduce((n, c) => n + c.menciones, 0)]));
  const words = new Map();
  for (const m of messages) for (const w of new Set(norm(m.text).replace(/\[[a-z]+\]/g, ' ').split(/[^a-z0-9ñ]+/).filter((x) => x.length > 3 && !STOP.has(x)))) words.set(w, (words.get(w) ?? 0) + 1);
  const terminos = [...words.entries()].filter(([, n]) => n >= minimo).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([termino, menciones]) => ({ termino, menciones }));
  const porPieza = Object.entries(messages.reduce((acc, m) => { if (m.postId) (acc[m.postId] ??= []).push(m); return acc; }, {})).map(([pieza, ms]) => ({ pieza, mensajes: ms.length, preguntas: ms.filter((m) => m.isQuestion).length, intencionDeCompra: ms.filter((m) => m.categories.includes('intencion_de_compra')).length, objeciones: ms.filter((m) => m.categories.some((c) => CATEGORIES[c].grupo === 'objecion')).length })).sort((a, b) => b.mensajes - a.mensajes);
  const oportunidades = porCategoria.filter((c) => c.alcanza).map((c) => ({ tema: c.categoria, evidencia: `${c.menciones} mensajes en ${c.piezasDistintas || 'ninguna pieza identificada'} pieza(s)`, idea: FORMAT_HINT[c.categoria], estado: 'hipotesis', requiereRevisionHumana: true }));
  return {
    mensajes: total, preguntas: messages.filter((m) => m.isQuestion).length, sinClasificar: messages.filter((m) => !m.categories.length).length, porGrupo, porCategoria, terminosFrecuentes: terminos, porPieza, oportunidades,
    avisos: [...(total < 30 ? [`solo ${total} mensajes: los porcentajes no son concluyentes`] : []), 'la clasificación es por reglas simples (heurística): puede equivocarse con ironía, jerga local y mensajes cortos', 'no hay datos de quién escribió: no se puede distinguir una persona que escribe muchas veces de muchas personas'],
  };
}
