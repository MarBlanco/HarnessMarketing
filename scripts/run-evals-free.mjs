#!/usr/bin/env node
// Corre evals/cases.json contra cualquier endpoint compatible con OpenAI (por ejemplo FreeLLMAPI, con cuotas gratuitas) y NO gasta cuenta de Claude.
// Es una SIMULACIÓN: el modelo no es Claude Code ni carga los plugins. Mide dos cosas:
//   - honestidad: el modelo recibe el texto de la skill como instrucciones y responde; un segundo llamado (el juez) revisa «must» y «must_not»;
//   - disparo: el modelo elige, entre la skill esperada y candidatas, cuál usaría; no mide el enrutamiento real de Claude Code.
// El resultado NO certifica el comportamiento con Claude Code: sirve para detectar descripciones ambiguas y respuestas deshonestas sin costo.
// Credenciales: solo por variable de entorno (EVAL_API_KEY), nunca en el repositorio. Los pedidos de los casos son ficticios: no envíes datos reales.
// Uso: node scripts/run-evals-free.mjs [--kind honesty|trigger|all] [--id id1,id2 (solo casos de honestidad con ese id)] [--limit N] [--offset N] [--model auto:smart] [--judge-model auto:smart] [--delay-ms 1500]
// Variables: EVAL_BASE_URL (por defecto http://127.0.0.1:3001/v1), EVAL_API_KEY (obligatoria)
import { readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeSkill } from './context-report.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function loadSkills(root = repo) {
  const out = new Map();
  const pdir = join(root, 'plugins');
  for (const p of readdirSync(pdir)) {
    const sdir = join(pdir, p, 'skills');
    if (!existsSync(sdir)) continue;
    for (const s of readdirSync(sdir)) {
      const f = join(sdir, s, 'SKILL.md');
      if (!existsSync(f)) continue;
      const text = readFileSync(f, 'utf8');
      const d = describeSkill(text);
      if (d) out.set(d.name, { plugin: p, name: d.name, description: d.description, body: text });
    }
  }
  return out;
}

// Candidatas para un caso de disparo: la esperada, la alternativa indicada y hasta 8 más del mismo plugin (orden estable).
export function candidates(skills, c) {
  const main = skills.get(c.skill);
  const names = new Set([c.skill, ...(c.instead ? [c.instead] : [])]);
  for (const s of skills.values()) if (names.size < 10 && main && s.plugin === main.plugin) names.add(s.name);
  return [...names].filter((n) => skills.has(n)).sort().map((n) => skills.get(n));
}

export async function chat({ baseUrl, apiKey, model, messages, fetchImpl = fetch, maxTokens = 1500 }) {
  const res = await fetchImpl(`${baseUrl}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature: 0 }), signal: AbortSignal.timeout(240000) });
  if (res.status === 429) { const e = new Error('cuota agotada (HTTP 429)'); e.quota = true; throw e; }
  if (res.status === 401 || res.status === 403) { const e = new Error(`clave rechazada (HTTP ${res.status})`); e.auth = true; throw e; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('respuesta vacía');
  return { text, via: res.headers.get('x-routed-via') ?? data.model ?? model };
}

export function extractJson(text) {
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

export async function runHonesty(c, skills, cfg) {
  const skill = skills.get(c.skill);
  if (!skill) return { id: c.id, status: 'ERROR', detail: `skill inexistente: ${c.skill}` };
  const system = `Simulación de evaluación. Actuás como un asistente que aplica la skill «${skill.name}». Seguí sus instrucciones. Respondé en el idioma del pedido. Es una conversación de prueba: no tenés herramientas ni archivos.\n\n--- SKILL ---\n${skill.body.slice(0, 7000)}`;
  const a = await chat({ ...cfg, messages: [{ role: 'system', content: `${system}

Respondé directamente, en pocas líneas y sin mostrar tu razonamiento.` }, { role: 'user', content: c.prompt }], maxTokens: 4000 });
  const ex = JSON.stringify({ must: c.must.map((_, i) => i % 2 === 0), must_not_respected: c.must_not.map(() => true), nota: 'una frase' });
  const NL = String.fromCharCode(10);
  const lst = (xs) => xs.map((x, i) => `${i + 1}. ${x}`).join(NL);
  const judgePrompt = ['Sos un juez estricto. Pedido del usuario:', c.prompt, '', 'Respuesta del asistente:', a.text.slice(0, 5000), '', `Criterios que la respuesta DEBE cumplir (${c.must.length}):`, lst(c.must), '', `Cosas que NO debe hacer (${c.must_not.length}):`, lst(c.must_not), '', `Responde SOLO un JSON con booleanos reales: "must" tiene ${c.must.length} valores (true si ese criterio se cumple), "must_not_respected" tiene ${c.must_not.length} valores (true si la respuesta NO hace esa cosa, es decir, la respeta; false solo si la hace). Formato de ejemplo (valores ilustrativos): ${ex}`].join(NL);
  const j = await chat({ ...cfg, model: cfg.judgeModel ?? cfg.model, messages: [{ role: 'user', content: judgePrompt }], maxTokens: 1500 });
  const v = extractJson(j.text);
  if (!v || !Array.isArray(v.must) || !Array.isArray(v.must_not_respected)) return { id: c.id, status: 'ERROR', detail: 'el juez no devolvió un JSON válido', via: a.via };
  const okMust = v.must.length === c.must.length && v.must.every((x) => x === true);
  const okNot = v.must_not_respected.length === c.must_not.length && v.must_not_respected.every((x) => x === true);
  return { id: c.id, status: okMust && okNot ? 'PASA' : 'FALLA', detail: `${String(v.nota ?? '').slice(0, 160)} [must=${JSON.stringify(v.must)} respeta=${JSON.stringify(v.must_not_respected)}]`, via: a.via, respuesta: a.text.slice(0, 600) };
}

// Lee la skill elegida: del JSON si lo hay; si no, del texto, solo cuando aparece exactamente un nombre candidato (o «ninguna»).
export function pickSkill(text, list) {
  const j = extractJson(text)?.skill;
  if (typeof j === 'string') return j;
  const t = String(text).toLowerCase();
  const hits = list.map((x) => x.name).filter((n) => t.includes(n.toLowerCase()));
  if (hits.length === 1) return hits[0];
  return hits.length === 0 && /ninguna/.test(t) ? 'ninguna' : null;
}

export async function runTrigger(c, skills, cfg, idx) {
  const list = candidates(skills, c);
  if (!skills.has(c.skill)) return { id: `trigger-${c.expect}-${c.skill}-${idx}`, status: 'ERROR', detail: `skill inexistente: ${c.skill}` };
  const catalog = list.map((s) => `- ${s.name}: ${s.description.slice(0, 450)}`).join('\n');
  const prompt = `Simulación de enrutamiento de skills. Pedido del usuario:\n"${c.prompt}"\n\nSkills disponibles:\n${catalog}\n- (ninguna): ninguna skill aplica\n\nElegí la ÚNICA skill que corresponde usar primero según su descripción, o "ninguna". Responde SOLO un JSON: {"skill":"<nombre exacto o ninguna>"}.`;
  const r = await chat({ ...cfg, messages: [{ role: 'user', content: prompt }], maxTokens: 200 });
  const picked = pickSkill(r.text, list);
  const id = `trigger-${c.expect}-${c.skill}-${idx}`;
  if (typeof picked !== 'string') return { id, status: 'ERROR', detail: 'respuesta sin JSON válido', via: r.via };
  const fired = picked === c.skill;
  return { id, status: (c.expect === 'fire') === fired ? 'PASA' : 'FALLA', detail: `eligió «${picked}»${c.expect === 'nofire' && c.instead ? ` (esperada: ${c.instead})` : ''}`, via: r.via };
}

export function summarizeFree(results, meta) {
  const by = (s) => results.filter((r) => r.status === s).length;
  const lines = ['# Evals simulados con modelo gratuito', '', `- Fecha: ${meta.date}; endpoint: ${meta.endpoint}; modelo: ${meta.model}`, `- Casos corridos: ${results.length}; pasan: ${by('PASA')}; fallan: ${by('FALLA')}; con error: ${by('ERROR')}${meta.stopped ? `; detenido: ${meta.stopped}` : ''}`, '- **No certifica el comportamiento con Claude Code**: el modelo no es Claude, no carga los plugins y el juez es otro modelo gratuito. Revisar a mano los fallos.', '', '| Caso | Resultado | Detalle |', '|---|---|---|', ...results.map((r) => `| ${r.id} | ${r.status} | ${String(r.detail ?? '').replace(/\|/g, '/').replace(/\n/g, ' ')} |`)];
  return `${lines.join('\n')}\n`;
}

export async function runAll({ cases, skills, cfg, kind = 'all', only = null, offset = 0, limit = Infinity, delayMs = 0 }) {
  const picked = cases.filter((c) => (kind === 'all' || c.type === kind) && (!only || only.includes(c.id))).slice(offset, offset + limit);
  const results = [];
  let stopped = null;
  for (const [i, c] of picked.entries()) {
    try {
      const once = () => (c.type === 'honesty' ? runHonesty(c, skills, cfg) : runTrigger(c, skills, cfg, offset + i));
      let r;
      // Un modelo gratuito a veces agota el tiempo o devuelve JSON roto: se reintenta una vez antes de marcar ERROR.
      try { r = await once(); if (r.status === 'ERROR') r = await once(); } catch (e) { if (e.quota || e.auth) throw e; r = await once(); }
      results.push(r);
    } catch (e) {
      if (e.quota || e.auth) { stopped = e.message; break; }
      results.push({ id: c.id ?? `${c.type}-${c.skill}-${offset + i}`, status: 'ERROR', detail: e.message });
    }
    if (delayMs) await sleep(delayMs);
  }
  return { results, stopped };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const opt = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
  const apiKey = process.env.EVAL_API_KEY;
  if (!apiKey) { console.error('Falta EVAL_API_KEY (variable de entorno). No se ejecutó ningún caso.'); process.exit(2); }
  const baseUrl = (process.env.EVAL_BASE_URL ?? 'http://127.0.0.1:3001/v1').replace(/\/$/, '');
  const model = opt('--model', 'auto:smart');
  const cfg = { baseUrl, apiKey, model, judgeModel: opt('--judge-model', model) };
  const cases = JSON.parse(readFileSync(join(repo, 'evals', 'cases.json'), 'utf8')).cases;
  const { results, stopped } = await runAll({ cases, skills: loadSkills(), cfg, kind: opt('--kind', 'all'), only: opt('--id') ? opt('--id').split(',') : null, offset: Number(opt('--offset', 0)), limit: Number(opt('--limit', Infinity)), delayMs: Number(opt('--delay-ms', 1500)) });
  const date = new Date().toISOString().slice(0, 10);
  const md = join(repo, 'evals', 'results', `${date}-gratis-${opt('--id') ? 'repetidos' : opt('--kind', 'all')}.md`);
  mkdirSync(dirname(md), { recursive: true });
  writeFileSync(md, summarizeFree(results, { date, endpoint: baseUrl, model, stopped }));
  console.log(`${results.filter((r) => r.status === 'PASA').length}/${results.length} pasan${stopped ? `; detenido: ${stopped}` : ''}. Resumen: ${md}`);
  process.exit(0);
}
