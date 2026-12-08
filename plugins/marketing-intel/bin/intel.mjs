#!/usr/bin/env node
// marketing-intel · línea de comandos. Sin dependencias; solo YouTube usa la red, y solo con la clave del operador
// en la variable de entorno YOUTUBE_API_KEY (nunca como argumento, para que no quede en el historial).
// Uso:
//   node bin/intel.mjs import <archivo.csv|json> [--root .]          carga ingreso manual al catálogo
//   node bin/intel.mjs search --q "<texto>" [--region AR] [--lang es] [--after 2026-11-01] [--root .]
//   node bin/intel.mjs rank [--root .] [--top 20]                    puntúa y ordena lo que hay en el catálogo
//   node bin/intel.mjs trends --term <t> --platform youtube --region AR --niche <n> [--root .]
//   node bin/intel.mjs state <cliente> <videoId> [--status analizado] [--tags a,b] [--root .]
//   node bin/intel.mjs purge [--root .]                              borra lo vencido
//   node bin/intel.mjs own-import <archivo.csv> --tenant <id> [--root .]   carga las métricas de las piezas propias del cliente
//   node bin/intel.mjs own-import-ig <respuesta.json> --tenant <id> --observed-at <fecha> [--watch-unit ms|s]   respuesta de insights de la API de Instagram (cuenta propia)
//   node bin/intel.mjs own-import-tiktok <respuesta.json> --tenant <id> --observed-at <fecha> [--followers N]   respuesta de la Display API de TikTok (cuenta propia)
//   node bin/intel.mjs own-import <archivo.csv> ... --map "Columna del panel=columna,..."   renombra columnas del CSV; no se asume ningún formato de exportación
//   node bin/intel.mjs own-compare --tenant <id> --a-from 2026-10-01 --a-to 2026-10-31 --b-from 2026-11-01 --b-to 2026-11-30
//   node bin/intel.mjs av-analyze --tenant <id> --post instagram:ID [--captions <srt|vtt>] [--video <archivo local> [--threshold 0.3]] [--duration S --cuts "1.2,3.4"]   gancho, cortes, habla y llamado a la acción
//   node bin/intel.mjs av-patterns --tenant <id>      qué patrones se repiten en las piezas mejor puntuadas
//   node bin/intel.mjs audience-import <csv: platform,post_id,kind,date,text> --tenant <id>   comentarios y mensajes depurados, sin autor
//   node bin/intel.mjs audience-report --tenant <id> [--platform instagram] [--since 2026-11-01] [--min 3]   qué preguntan, objetan y necesitan
//   node bin/intel.mjs competitors-import <csv de observaciones> --tenant <id>   publicaciones PÚBLICAS de competidores anotadas a mano
//   node bin/intel.mjs competitors-report --tenant <id> [--platform tiktok] [--min 3]   qué hace cada uno y qué brechas hay frente a los pilares propios
//   node bin/intel.mjs learning-add --tenant <id> --statement "..." --source-type audiencia|competencia|piezas_propias|oportunidad --source-ref "..." --evidence "..." --variable gancho|formato|... --control "..." [--value "..."]
//   node bin/intel.mjs learning-attach <E-0001> --post instagram:ID --tenant <id>   asocia una pieza ya publicada al experimento
//   node bin/intel.mjs learning-report --tenant <id>   resultado de cada experimento y reglas candidatas
//   node bin/intel.mjs learning-approve <E-0001> --by "nombre" --tenant <id>   una persona adopta una regla apoyada
//   node bin/intel.mjs business-import <csv> --kind products|campaigns|campaign-posts|sales --tenant <id>   planillas del cliente (sin datos personales)
//   node bin/intel.mjs business-report --tenant <id> [--since 2026-11-01] [--until 2026-11-30]   rentabilidad por producto y campaña, clientes y recompra
//   node bin/intel.mjs own-rank --tenant <id> [--platform instagram] [--top 20] [--root .]
//   node bin/intel.mjs own-summary --tenant <id> [--root .]          qué formatos, pilares y ganchos se repiten
//   node bin/intel.mjs leads-import <archivo.csv> --tenant <id> [--root .]  carga conversaciones con su origen (sin datos personales)
//   node bin/intel.mjs funnel --tenant <id> [--since 2026-11-01] [--by formato|pilar|plataforma|origen] [--root .]  embudo, tasas por etapa, motivos de pérdida y reparto
import { readFileSync } from 'node:fs';
import { createYouTubeAdapter } from '../lib/adapters/youtube.mjs';
import { parseManual } from '../lib/adapters/manual.mjs';
import { loadBaselines, loadItems, loadSnapshots, setState, purgeExpired, saveBaseline, upsertItems } from '../lib/library.mjs';
import { addDays } from '../lib/model.mjs';
import { rank, scoreVideo } from '../lib/score.mjs';
import { funnel, funnelBy, loadLeads, parseLeads, upsertLeads } from '../lib/attribution.mjs';
import { loadOwnPosts, parseOwnPosts, upsertOwnPosts } from '../lib/own.mjs';
import { importInstagram, importTikTok, remapHeader } from '../lib/own-import-api.mjs';
import { comparePeriods, rankOwn, scoreAll, summarizeByGroup } from '../lib/own-score.mjs';
import { businessReport, loadBusiness, parseBusiness, upsertBusiness } from '../lib/business.mjs';
import { approveRule, attachPost, createExperiment, learningReport, loadLedger } from '../lib/learning.mjs';
import { competitorReport, loadObservations, parseObservations, upsertObservations } from '../lib/competitors.mjs';
import { audienceReport, loadMessages, parseMessages, upsertMessages } from '../lib/audience.mjs';
import { breakdown, ffmpegAvailable, parseCaptions, patternLibrary, probeVideo } from '../lib/av.mjs';
import { loadBreakdowns, upsertBreakdown } from '../lib/av-store.mjs';
import { validate } from '../lib/validate.mjs';
import { batchesFromCatalog, detectTrend } from '../lib/trends.mjs';

function parseArgs(argv) {
  const flags = {};
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) {
      flags[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[(i += 1)];
    } else rest.push(argv[i]);
  }
  return { flags, rest };
}

function needTenant(flags) {
  if (!flags.tenant || flags.tenant === true) throw new Error('falta --tenant <id del cliente>');
  return String(flags.tenant);
}

async function main() {
  const { flags, rest } = parseArgs(process.argv.slice(2));
  const [cmd, arg] = rest;
  const root = String(flags.root ?? process.cwd());
  if (cmd === 'import') {
    if (!arg) throw new Error('falta el archivo');
    const { items, errors } = parseManual(readFileSync(arg, 'utf8'), { format: arg.toLowerCase().endsWith('.json') ? 'json' : 'csv' });
    const r = items.length ? upsertItems(root, items) : { added: 0, updated: 0 };
    console.log(JSON.stringify({ ...r, rechazadas: errors }, null, 2));
    process.exitCode = errors.length && !items.length ? 1 : 0;
  } else if (cmd === 'search') {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) throw new Error('falta la variable de entorno YOUTUBE_API_KEY (la carga el operador; no se pasa por argumento)');
    if (!flags.q || flags.q === true) throw new Error('falta --q');
    const yt = createYouTubeAdapter({ apiKey });
    const found = await yt.search({ q: flags.q, channelId: flags.channel, regionCode: flags.region, relevanceLanguage: flags.lang, publishedAfter: flags.after ? new Date(flags.after).toISOString() : undefined, maxResults: flags.max ? Number(flags.max) : 25 });
    const items = await yt.getByIds(found.map((f) => f.videoId));
    const r = items.length ? upsertItems(root, items) : { added: 0, updated: 0 };
    const channels = [...new Set(items.map((i) => i.channel?.id).filter(Boolean))].slice(0, Number(flags.baselines ?? 10));
    for (const ch of channels) saveBaseline(root, ch, await yt.channelBaseline(ch), addDays(new Date(), yt.retentionDays).toISOString());
    console.log(JSON.stringify({ ...r, encontrados: found.length, cuota: yt.quota() }, null, 2));
  } else if (cmd === 'rank') {
    const items = loadItems(root);
    const baselines = loadBaselines(root);
    const scores = items.map((it) => scoreVideo(it, { baseline: baselines[it.channel?.id], cohort: items.filter((o) => o.platform === it.platform) }));
    const top = rank(scores).slice(0, Number(flags.top ?? 20)).map((s) => ({ video: s.videoId, puntuacion: s.score, confianza: s.confidence, etiqueta: s.label, faltan: s.missing }));
    console.log(JSON.stringify(top, null, 2));
  } else if (cmd === 'trends') {
    const batches = batchesFromCatalog(loadItems(root), loadSnapshots(root));
    console.log(JSON.stringify(detectTrend({ term: String(flags.term), platform: String(flags.platform ?? 'youtube'), niche: String(flags.niche ?? ''), region: String(flags.region ?? ''), batches }), null, 2));
  } else if (cmd === 'state') {
    const [, tenant, videoId] = rest;
    console.log(JSON.stringify(setState(root, tenant, videoId, { status: typeof flags.status === 'string' ? flags.status : undefined, tags: typeof flags.tags === 'string' ? flags.tags.split(',') : undefined }), null, 2));
  } else if (cmd === 'own-import' || cmd === 'leads-import') {
    if (!arg) throw new Error('falta el archivo');
    const tenant = needTenant(flags);
    let text = readFileSync(arg, 'utf8');
    if (cmd === 'own-import' && typeof flags.map === 'string') text = remapHeader(text, flags.map);
    const parsed = cmd === 'own-import' ? parseOwnPosts(text) : parseLeads(text);
    const rows = parsed.posts ?? parsed.leads;
    const r = rows.length ? (cmd === 'own-import' ? upsertOwnPosts(root, tenant, rows) : upsertLeads(root, tenant, rows)) : { added: 0, updated: 0 };
    console.log(JSON.stringify({ ...r, rechazadas: parsed.errors }, null, 2));
    process.exitCode = parsed.errors.length && !rows.length ? 1 : 0;
  } else if (cmd === 'own-import-ig' || cmd === 'own-import-tiktok') {
    if (!arg) throw new Error('falta el archivo JSON con la respuesta de la API');
    const tenant = needTenant(flags);
    const json = JSON.parse(readFileSync(arg, 'utf8'));
    const observedAt = typeof flags['observed-at'] === 'string' ? flags['observed-at'] : undefined;
    const parsed = cmd === 'own-import-ig' ? importInstagram(json, { observedAt, watchUnit: typeof flags['watch-unit'] === 'string' ? flags['watch-unit'] : undefined }) : importTikTok(json, { observedAt, followers: typeof flags.followers === 'string' ? flags.followers : undefined });
    const r = parsed.posts.length ? upsertOwnPosts(root, tenant, parsed.posts) : { added: 0, updated: 0 };
    console.log(JSON.stringify({ ...r, rechazadas: parsed.errors, notas: parsed.notes }, null, 2));
    process.exitCode = parsed.errors.length && !parsed.posts.length ? 1 : 0;
  } else if (cmd === 'audience-import') {
    if (!arg) throw new Error('falta el archivo CSV (platform,post_id,kind,date,text)');
    const tenant = needTenant(flags);
    const parsed = parseMessages(readFileSync(arg, 'utf8'));
    const r = parsed.messages.length ? upsertMessages(root, tenant, parsed.messages) : { added: 0, duplicados: 0 };
    console.log(JSON.stringify({ ...r, rechazadas: parsed.errors }, null, 2));
    process.exitCode = parsed.errors.length && !parsed.messages.length ? 1 : 0;
  } else if (cmd === 'audience-report') {
    const tenant = needTenant(flags);
    const since = typeof flags.since === 'string' ? Date.parse(flags.since) : null;
    const ms = loadMessages(root, tenant).filter((m) => (!flags.platform || m.platform === flags.platform) && (since === null || Date.parse(m.date) >= since));
    console.log(JSON.stringify(audienceReport(ms, { minimo: typeof flags.min === 'string' ? Number(flags.min) : 3 }), null, 2));
  } else if (cmd === 'competitors-import') {
    if (!arg) throw new Error('falta el archivo CSV de observaciones');
    const tenant = needTenant(flags);
    const parsed = parseObservations(readFileSync(arg, 'utf8'));
    const r = parsed.observations.length ? upsertObservations(root, tenant, parsed.observations) : { added: 0, updated: 0 };
    console.log(JSON.stringify({ ...r, rechazadas: parsed.errors }, null, 2));
    process.exitCode = parsed.errors.length && !parsed.observations.length ? 1 : 0;
  } else if (cmd === 'competitors-report') {
    const tenant = needTenant(flags);
    const obs = loadObservations(root, tenant).filter((o) => !flags.platform || o.platform === flags.platform);
    console.log(JSON.stringify(competitorReport(obs, loadOwnPosts(root, tenant).filter((p) => !flags.platform || p.platform === flags.platform), { minimo: typeof flags.min === 'string' ? Number(flags.min) : 3 }), null, 2));
  } else if (cmd === 'learning-add') {
    const r = createExperiment(root, needTenant(flags), { statement: flags.statement, sourceType: flags['source-type'], sourceRef: flags['source-ref'], evidence: flags.evidence, variable: flags.variable, value: flags.value, control: flags.control });
    console.log(JSON.stringify(r, null, 2));
    process.exitCode = r.errors ? 1 : 0;
  } else if (cmd === 'learning-attach') {
    const tenant = needTenant(flags);
    const r = attachPost(root, tenant, arg, String(flags.post ?? ''), loadOwnPosts(root, tenant));
    console.log(JSON.stringify(r, null, 2));
    process.exitCode = r.errors ? 1 : 0;
  } else if (cmd === 'learning-approve') {
    const tenant = needTenant(flags);
    const r = approveRule(root, tenant, arg, typeof flags.by === 'string' ? flags.by : '', loadOwnPosts(root, tenant));
    console.log(JSON.stringify(r, null, 2));
    process.exitCode = r.errors ? 1 : 0;
  } else if (cmd === 'learning-report') {
    const tenant = needTenant(flags);
    console.log(JSON.stringify(learningReport(loadLedger(root, tenant), loadOwnPosts(root, tenant)), null, 2));
  } else if (cmd === 'business-import') {
    if (!arg) throw new Error('falta el archivo CSV');
    const tenant = needTenant(flags);
    const kind = String(flags.kind ?? '');
    const parsed = parseBusiness(kind, readFileSync(arg, 'utf8'));
    const r = parsed.rows.length ? upsertBusiness(root, tenant, kind, parsed.rows) : { added: 0, updated: 0 };
    console.log(JSON.stringify({ ...r, rechazadas: parsed.errors }, null, 2));
    process.exitCode = parsed.errors.length && !parsed.rows.length ? 1 : 0;
  } else if (cmd === 'business-report') {
    const tenant = needTenant(flags);
    const data = { products: loadBusiness(root, tenant, 'products'), campaigns: loadBusiness(root, tenant, 'campaigns'), campaignPosts: loadBusiness(root, tenant, 'campaign-posts'), sales: loadBusiness(root, tenant, 'sales'), leads: loadLeads(root, tenant) };
    console.log(JSON.stringify(businessReport(data, { since: typeof flags.since === 'string' ? flags.since : undefined, until: typeof flags.until === 'string' ? flags.until : undefined }), null, 2));
  } else if (cmd === 'av-analyze') {
    const tenant = needTenant(flags);
    const id = String(flags.post ?? '');
    const m = id.match(/^(instagram|tiktok):([A-Za-z0-9._-]{2,80})$/);
    if (!m) throw new Error('falta --post plataforma:id de una pieza propia (p. ej. instagram:ABC123)');
    const segments = typeof flags.captions === 'string' ? parseCaptions(readFileSync(flags.captions, 'utf8')) : [];
    let durationSec = typeof flags.duration === 'string' ? Number(flags.duration) : undefined;
    let cuts = typeof flags.cuts === 'string' ? flags.cuts.split(',').map(Number).filter((n) => Number.isFinite(n) && n > 0).sort((a, b2) => a - b2) : null;
    let scenes = null;
    if (typeof flags.video === 'string') {
      if (!ffmpegAvailable()) throw new Error('ffmpeg/ffprobe no están instalados: pasá --duration y --cuts a mano');
      const p = probeVideo(flags.video, { threshold: typeof flags.threshold === 'string' ? Number(flags.threshold) : 0.3 });
      if (p.error) throw new Error(p.error);
      durationSec = p.durationSec;
      cuts = p.cuts;
      scenes = 'ffmpeg';
    }
    const rec = breakdown({ id, platform: m[1], postId: m[2], durationSec, segments, cuts, scenes, analyzedAt: new Date().toISOString() });
    const errs = validate(JSON.parse(readFileSync(new URL('../schemas/av-breakdown.schema.json', import.meta.url), 'utf8')), rec);
    if (errs.length) throw new Error(`registro inválido: ${errs.join('; ')}`);
    console.log(JSON.stringify({ ...upsertBreakdown(root, tenant, rec), registro: rec }, null, 2));
  } else if (cmd === 'av-patterns') {
    const tenant = needTenant(flags);
    console.log(JSON.stringify(patternLibrary(loadBreakdowns(root, tenant), scoreAll(loadOwnPosts(root, tenant))), null, 2));
  } else if (cmd === 'own-compare') {
    const posts = loadOwnPosts(root, needTenant(flags)).filter((p) => !flags.platform || p.platform === flags.platform);
    for (const k of ['a-from', 'a-to', 'b-from', 'b-to']) if (typeof flags[k] !== 'string') throw new Error('faltan --a-from --a-to --b-from --b-to (AAAA-MM-DD)');
    console.log(JSON.stringify(comparePeriods(posts, scoreAll(posts), { from: flags['a-from'], to: flags['a-to'] }, { from: flags['b-from'], to: flags['b-to'] }), null, 2));
  } else if (cmd === 'own-rank' || cmd === 'own-summary') {
    const posts = loadOwnPosts(root, needTenant(flags)).filter((p) => !flags.platform || p.platform === flags.platform);
    const scores = scoreAll(posts);
    if (cmd === 'own-summary') console.log(JSON.stringify({ piezas: posts.length, ...summarizeByGroup(posts, scores) }, null, 2));
    else console.log(JSON.stringify(rankOwn(scores).slice(0, Number(flags.top ?? 20)).map((s) => ({ pieza: s.postId, puntuacion: s.score, confianza: s.confidence, etiqueta: s.label, componentes: s.components.map((c) => `${c.name}=${c.value} (x${c.ratio})`), faltan: s.missing })), null, 2));
  } else if (cmd === 'funnel') {
    const tenant = needTenant(flags);
    const since = typeof flags.since === 'string' ? flags.since : undefined;
    const leads = loadLeads(root, tenant);
    const posts = loadOwnPosts(root, tenant);
    if (typeof flags.by === 'string') console.log(JSON.stringify(funnelBy(since ? leads.filter((l) => Date.parse(l.firstContactAt) >= Date.parse(since)) : leads, posts, flags.by), null, 2));
    else console.log(JSON.stringify(funnel(leads, posts, { since }), null, 2));
  } else if (cmd === 'purge') {
    console.log(JSON.stringify(purgeExpired(root), null, 2));
  } else {
    throw new Error('comando desconocido. Usá import, search, rank, trends, state, purge, own-import, own-import-ig, own-import-tiktok, own-rank, own-summary, own-compare, av-analyze, av-patterns, audience-import, audience-report, competitors-import, competitors-report, learning-add, learning-attach, learning-approve, learning-report, business-import, business-report, leads-import o funnel');
  }
}

main().catch((err) => {
  console.error(`[marketing-intel] ${err.message}`);
  process.exitCode = 1;
});
