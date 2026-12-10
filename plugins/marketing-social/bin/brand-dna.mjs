#!/usr/bin/env node
// Uso: node bin/brand-dna.mjs <url-pública | archivo.html> [--out señales.json]
// Lee una página pública (o un HTML guardado) y devuelve las señales de marca con su fuente. No publica ni escribe en tenants/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { extractBrandSignals, fetchPage } from '../lib/brand-dna.mjs';

const argv = process.argv.slice(2);
const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : undefined;
const target = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--out');
if (!target) { console.error('Uso: brand-dna <url-pública | archivo.html> [--out señales.json]'); process.exit(1); }
try {
  let signals;
  if (/^https?:\/\//i.test(target)) {
    const { html, url } = await fetchPage(target);
    signals = extractBrandSignals(html, url);
  } else {
    signals = extractBrandSignals(readFileSync(resolve(target), 'utf8'), `file:${resolve(target)}`);
  }
  const json = JSON.stringify(signals, null, 2);
  if (out) { mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(out, json); console.log(`señales de marca -> ${out} (hipótesis: confirmar con el cliente)`); } else console.log(json);
} catch (x) { console.error(`brand-dna: ${x.message}`); process.exit(1); }
