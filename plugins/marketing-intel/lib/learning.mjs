// marketing-intel · ciclo de aprendizaje: investigación → hipótesis → pieza → medición → aprendizaje. Un registro por experimento.
// Reglas que el código hace cumplir:
//   - una hipótesis nace de una fuente con evidencia (audiencia, competencia, piezas propias u oportunidad), no de una corazonada;
//   - cada experimento prueba UNA variable y dice cuál es el control;
//   - el resultado sale de la puntuación de las piezas propias (own-v1) y solo concluye con confianza suficiente;
//   - una regla candidata exige 3 piezas medidas y 2 de cada 3 por encima de lo normal; solo una persona la aprueba;
//   - nada se publica desde aquí: se registra lo que ya se publicó y se mide.
import { join } from 'node:path';
import { readJsonl, TENANT_ID, toJsonl, writeAtomic } from './library.mjs';
import { scoreAll } from './own-score.mjs';

export const SOURCE_TYPES = ['audiencia', 'competencia', 'piezas_propias', 'oportunidad'];
export const VARIABLES = ['gancho', 'formato', 'duracion', 'llamado_a_la_accion', 'tema', 'horario', 'oferta', 'miniatura', 'otro'];
export const MIN_PIECES = 3;
const POST = /^(instagram|tiktok):[\w.-]{2,80}$/;
const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

const file = (root, tenant) => {
  if (!TENANT_ID.test(String(tenant))) throw new Error(`identificador de cliente inválido: ${tenant}`);
  return join(root, 'tenants', tenant, 'learning', 'ledger.jsonl');
};
export const loadLedger = (root, tenant) => readJsonl(file(root, tenant));
const save = (root, tenant, rows) => writeAtomic(file(root, tenant), toJsonl(rows));

export function createExperiment(root, tenant, input, now = new Date()) {
  const statement = text(input.statement, 240);
  const evidence = text(input.evidence, 300);
  const variable = String(input.variable ?? '');
  const sourceType = String(input.sourceType ?? '');
  const errors = [];
  if (statement.length < 15) errors.push('la hipótesis debe tener al menos 15 caracteres y decir qué se espera');
  if (!SOURCE_TYPES.includes(sourceType)) errors.push(`la fuente debe ser una de ${SOURCE_TYPES.join(', ')}`);
  if (!text(input.sourceRef, 120)) errors.push('falta la referencia de la fuente (qué informe, tema o pieza la originó)');
  if (evidence.length < 10) errors.push('falta la evidencia que respalda la hipótesis');
  if (!VARIABLES.includes(variable)) errors.push(`la variable debe ser una de ${VARIABLES.join(', ')}`);
  if (!text(input.control, 200)) errors.push('falta el control: con qué se compara la variable probada');
  if (errors.length) return { errors };
  const rows = loadLedger(root, tenant);
  const row = {
    id: `E-${String(rows.length + 1).padStart(4, '0')}`, createdAt: now.toISOString(), stage: 'planificado',
    hypothesis: { statement, source: { type: sourceType, ref: text(input.sourceRef, 120), evidence } },
    test: { variable, value: text(input.value, 120) || null, control: text(input.control, 200), minPieces: MIN_PIECES }, postIds: [],
  };
  save(root, tenant, [...rows, row]);
  return { experiment: row };
}

export function attachPost(root, tenant, id, postId, ownPosts) {
  const rows = loadLedger(root, tenant);
  const row = rows.find((r) => r.id === id);
  if (!row) return { errors: [`no existe el experimento ${id}`] };
  if (!POST.test(postId)) return { errors: ['postId debe ser plataforma:id, p. ej. instagram:ABC123'] };
  if (row.postIds.includes(postId)) return { errors: [`${postId} ya está en ${id}`] };
  if (rows.some((r) => r.id !== id && r.postIds.includes(postId))) return { errors: [`${postId} ya pertenece a otro experimento: una pieza no puede probar dos hipótesis a la vez`] };
  row.postIds.push(postId);
  row.stage = row.postIds.some((id2) => ownPosts.some((p) => p.id === id2)) ? 'medido' : 'publicado';
  save(root, tenant, rows);
  return { experiment: row };
}

const LABEL_TO_SIDE = { excepcional: 'por_encima', alto: 'por_encima', normal: 'normal', bajo: 'por_debajo' };

// Resultado de un experimento: qué lugar ocupó cada pieza medida frente a lo normal de su cuenta, formato y plataforma.
export function evaluateExperiment(row, ownPosts, scores = scoreAll(ownPosts)) {
  const byId = new Map(scores.map((s) => [s.postId, s]));
  const pieces = row.postIds.map((id) => {
    const s = byId.get(id);
    return { pieza: id, medida: Boolean(s), puntuacion: s?.score ?? null, confianza: s?.confidence ?? null, etiqueta: s?.label ?? 'sin_medir', lado: s ? LABEL_TO_SIDE[s.label] ?? 'inconcluso' : 'sin_medir' };
  });
  const measured = pieces.filter((p) => p.lado !== 'sin_medir');
  const conclusive = measured.filter((p) => p.lado !== 'inconcluso');
  const count = (lado) => conclusive.filter((p) => p.lado === lado).length;
  const out = { id: row.id, hipotesis: row.hypothesis.statement, variable: row.test.variable, valor: row.test.value, piezas: pieces, medidas: measured.length, concluyentes: conclusive.length, porEncima: count('por_encima'), normales: count('normal'), porDebajo: count('por_debajo') };
  if (conclusive.length < row.test.minPieces) return { ...out, veredicto: 'inconcluso', motivo: `hacen falta ${row.test.minPieces} piezas medidas con confianza suficiente; hay ${conclusive.length}` };
  const share = out.porEncima / conclusive.length;
  const veredicto = share >= 2 / 3 ? 'apoyada' : out.porDebajo / conclusive.length >= 2 / 3 ? 'refutada' : 'sin_diferencia_clara';
  return { ...out, veredicto, motivo: `${out.porEncima} por encima, ${out.normales} normales y ${out.porDebajo} por debajo de lo normal de la cuenta (correlación en ${conclusive.length} piezas; no prueba causa)` };
}

export function approveRule(root, tenant, id, by, ownPosts, now = new Date()) {
  const rows = loadLedger(root, tenant);
  const row = rows.find((r) => r.id === id);
  if (!row) return { errors: [`no existe el experimento ${id}`] };
  if (!text(by, 80)) return { errors: ['falta quién aprueba (--by): la regla la adopta una persona'] };
  const ev = evaluateExperiment(row, ownPosts);
  if (ev.veredicto !== 'apoyada') return { errors: [`solo se aprueba una hipótesis apoyada por 3 piezas medidas; ${id} está ${ev.veredicto}`] };
  row.approval = { by: text(by, 80), at: now.toISOString() };
  save(root, tenant, rows);
  return { experiment: row };
}

// Informe del ciclo: cada experimento con su resultado, y las reglas candidatas (≥3 piezas medidas, apoyadas) con su estado de aprobación.
export function learningReport(rows, ownPosts) {
  const scores = scoreAll(ownPosts);
  const experimentos = rows.map((r) => ({ ...evaluateExperiment(r, ownPosts, scores), etapa: r.stage, fuente: `${r.hypothesis.source.type}: ${r.hypothesis.source.ref}`, aprobadoPor: r.approval?.by ?? null }));
  const byRule = new Map();
  for (const e of experimentos.filter((x) => x.veredicto === 'apoyada')) {
    const k = `${e.variable}${e.valor ? `: ${e.valor}` : ''}`;
    if (!byRule.has(k)) byRule.set(k, []);
    byRule.get(k).push(e);
  }
  const reglas = [...byRule.entries()].map(([variable, es]) => ({ regla: variable, experimentosApoyados: es.map((e) => e.id), piezas: es.reduce((n, e) => n + e.concluyentes, 0), aprobada: es.every((e) => e.aprobadoPor), estado: es.every((e) => e.aprobadoPor) ? 'regla aprobada por una persona' : 'regla candidata: requiere aprobación humana', aviso: 'una regla es una pauta a probar de nuevo, no una ley: puede no repetirse con otro público, tema o momento' }));
  return {
    experimentos, reglas, resumen: { total: rows.length, apoyadas: experimentos.filter((e) => e.veredicto === 'apoyada').length, refutadas: experimentos.filter((e) => e.veredicto === 'refutada').length, inconclusos: experimentos.filter((e) => e.veredicto === 'inconcluso').length, sinDiferenciaClara: experimentos.filter((e) => e.veredicto === 'sin_diferencia_clara').length },
    avisos: ['los resultados dependen de la puntuación own-v1, cuyos pesos y umbrales no están calibrados', 'las piezas no se publicaron en condiciones controladas: otras variables también cambian entre ellas'],
  };
}
