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
import { readFileSync } from 'node:fs';
import { createYouTubeAdapter } from '../lib/adapters/youtube.mjs';
import { parseManual } from '../lib/adapters/manual.mjs';
import { loadBaselines, loadItems, loadSnapshots, setState, purgeExpired, saveBaseline, upsertItems } from '../lib/library.mjs';
import { addDays } from '../lib/model.mjs';
import { rank, scoreVideo } from '../lib/score.mjs';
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
  } else if (cmd === 'purge') {
    console.log(JSON.stringify(purgeExpired(root), null, 2));
  } else {
    throw new Error('comando desconocido. Usá import, search, rank, trends, state o purge');
  }
}

main().catch((err) => {
  console.error(`[marketing-intel] ${err.message}`);
  process.exitCode = 1;
});
