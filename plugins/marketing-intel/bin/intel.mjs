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
//   node bin/intel.mjs own-rank --tenant <id> [--platform instagram] [--top 20] [--root .]
//   node bin/intel.mjs own-summary --tenant <id> [--root .]          qué formatos, pilares y ganchos se repiten
//   node bin/intel.mjs leads-import <archivo.csv> --tenant <id> [--root .]  carga conversaciones con su origen (sin datos personales)
//   node bin/intel.mjs funnel --tenant <id> [--since 2026-11-01] [--root .]  embudo y reparto por pieza
import { readFileSync } from 'node:fs';
import { createYouTubeAdapter } from '../lib/adapters/youtube.mjs';
import { parseManual } from '../lib/adapters/manual.mjs';
import { loadBaselines, loadItems, loadSnapshots, setState, purgeExpired, saveBaseline, upsertItems } from '../lib/library.mjs';
import { addDays } from '../lib/model.mjs';
import { rank, scoreVideo } from '../lib/score.mjs';
import { funnel, loadLeads, parseLeads, upsertLeads } from '../lib/attribution.mjs';
import { loadOwnPosts, parseOwnPosts, upsertOwnPosts } from '../lib/own.mjs';
import { rankOwn, scoreAll, summarizeByGroup } from '../lib/own-score.mjs';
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
    const text = readFileSync(arg, 'utf8');
    const parsed = cmd === 'own-import' ? parseOwnPosts(text) : parseLeads(text);
    const rows = parsed.posts ?? parsed.leads;
    const r = rows.length ? (cmd === 'own-import' ? upsertOwnPosts(root, tenant, rows) : upsertLeads(root, tenant, rows)) : { added: 0, updated: 0 };
    console.log(JSON.stringify({ ...r, rechazadas: parsed.errors }, null, 2));
    process.exitCode = parsed.errors.length && !rows.length ? 1 : 0;
  } else if (cmd === 'own-rank' || cmd === 'own-summary') {
    const posts = loadOwnPosts(root, needTenant(flags)).filter((p) => !flags.platform || p.platform === flags.platform);
    const scores = scoreAll(posts);
    if (cmd === 'own-summary') console.log(JSON.stringify({ piezas: posts.length, ...summarizeByGroup(posts, scores) }, null, 2));
    else console.log(JSON.stringify(rankOwn(scores).slice(0, Number(flags.top ?? 20)).map((s) => ({ pieza: s.postId, puntuacion: s.score, confianza: s.confidence, etiqueta: s.label, componentes: s.components.map((c) => `${c.name}=${c.value} (x${c.ratio})`), faltan: s.missing })), null, 2));
  } else if (cmd === 'funnel') {
    const tenant = needTenant(flags);
    console.log(JSON.stringify(funnel(loadLeads(root, tenant), loadOwnPosts(root, tenant), { since: typeof flags.since === 'string' ? flags.since : undefined }), null, 2));
  } else if (cmd === 'purge') {
    console.log(JSON.stringify(purgeExpired(root), null, 2));
  } else {
    throw new Error('comando desconocido. Usá import, search, rank, trends, state, purge, own-import, own-rank, own-summary, leads-import o funnel');
  }
}

main().catch((err) => {
  console.error(`[marketing-intel] ${err.message}`);
  process.exitCode = 1;
});
