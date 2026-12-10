#!/usr/bin/env node
// Genera docs/demo/demo.mp4 con el propio módulo marketing-video: video vertical 9:16, sin audio, en bloques.
// Un título fijo, una ventana tipo terminal con una tarjeta de vista previa que cambia en cada bloque y una lista
// numerada cuyo ítem activo se resalta, con barra de progreso. Todo lo que se ve sale del repositorio o de
// comandos reales al correr el script: no se escribe a mano. Gratis y sin red. Requiere Windows (fuentes), ffmpeg y ffprobe.
// Uso: node docs/demo/build-demo.mjs [--work <carpeta de trabajo>]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newTimeline } from '../../plugins/marketing-video/lib/timeline.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cli = join(root, 'plugins', 'marketing-video', 'bin', 'video.mjs');
const wi = process.argv.indexOf('--work');
const work = resolve(wi > 0 ? process.argv[wi + 1] : join(tmpdir(), 'marketing-harness-demo'));
mkdirSync(join(work, 'slides'), { recursive: true });

const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error || r.status !== 0) throw new Error(`${cmd} falló: ${(r.stderr || r.error?.message || '').split('\n').slice(-6).join(' | ')}`);
  return r;
};
const read = (...p) => readFileSync(join(root, ...p), 'utf8').replace(/\r/g, '');
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const ls = (d) => readdirSync(join(root, d));
const out = (cmd, args) => { const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return `${r.stdout}\n${r.stderr}`; };
const W = 1080, H = 1920, CH = 45; // ancho de la tarjeta en caracteres

// ---- datos reales del repositorio ----
const plugins = ls('plugins').filter((p) => existsSync(join(root, 'plugins', p, '.claude-plugin', 'plugin.json')) && existsSync(join(root, 'plugins', p, 'skills')));
const skills = plugins.reduce((n, p) => n + ls(`plugins/${p}/skills`).filter((s) => existsSync(join(root, 'plugins', p, 'skills', s, 'SKILL.md'))).length, 0);
const agents = ls('plugins').reduce((n, p) => n + (existsSync(join(root, 'plugins', p, 'agents')) ? ls(`plugins/${p}/agents`).filter((x) => x.endsWith('.md')).length : 0), 0);
const contratos = ls('contracts').filter((x) => /\.ya?ml$/.test(x));
const gates = read('plugins/marketing-social/skills/content-review/SKILL.md').split('\n').filter((l) => /^\d\. \*\*M\d/.test(l)).map((l) => clip(l.replace(/^\d\. \*\*(M\d) — ([^*]+?)\.?\*\*.*/, '$1  $2'), CH));
const brand = read('tenants/examples/tienda-regalos.json').split('\n').slice(1, 17).map((l) => clip(l.replace(/^ {2}/, ''), CH));
const guard = read('plugins/marketing-core/hooks/guard-publish.mjs').split('\n').slice(1, 6).map((l) => clip(l.replace(/^\/\/ ?/, ''), CH));
const ventas = read('plugins/marketing-core/hooks/sales-lint.mjs').split('\n').slice(1, 6).map((l) => clip(l.replace(/^\/\/ ?/, ''), CH));
const cmds = read('plugins/marketing-video/bin/video.mjs').split('\n').filter((l) => /^\/\/\s+node bin\/video\.mjs (render|qc|voice|cover|publish-check|timeline style|review)\b/.test(l)).map((l) => clip(l.replace(/^\/\/\s+node bin\/video\.mjs /, '$ video ').replace(/\s{2,}.*/, ''), CH)).slice(0, 7);
const intel = ls('plugins/marketing-intel/commands').map((c) => `/${c.replace(/\.md$/, '')}`);
const ver = out('node', ['scripts/verify-all.mjs']).split('\n').map((l) => l.replace(/\x1b\[[0-9;]*m/g, '').trim()).filter(Boolean).slice(-8).map((l) => clip(l, CH));

const BLOQUES = [
  { nombre: 'Marca', cmd: '/brand-onboarding', card: [`tenants/examples/tienda-regalos.json`, '', ...brand] },
  { nombre: 'Contratos', cmd: 'contracts/', card: ['contracts/', `${contratos.length} formatos, uno por tipo de pieza`, '', ...contratos.slice(0, 12).map((c) => `  ${c}`)] },
  { nombre: 'Revisión', cmd: '/content-review', card: ['content-review', 'revisor independiente', '', ...gates] },
  { nombre: 'Aprobación', cmd: 'hooks/guard-publish', card: ['hooks/guard-publish.mjs', '', ...guard] },
  { nombre: 'Ventas', cmd: '/social-sales-flow', card: ['hooks/sales-lint.mjs', '', ...ventas] },
  { nombre: 'Video', cmd: '/video', card: ['marketing-video', 'gratis y local, con ffmpeg', '', ...cmds] },
  { nombre: 'Inteligencia', cmd: '/investigar', card: ['marketing-intel', 'comandos', '', ...intel] },
  { nombre: 'Verificación', cmd: '$ node scripts/verify-all.mjs', card: ['$ node scripts/verify-all.mjs', '', ...ver] },
];

const FONT = (n) => `C\\:/Windows/Fonts/${n}.ttf`;
const tag = (i) => String(i).padStart(2, '0');
const ACC = '0x38bdf8', ACC2 = '0xa78bfa';
const ease = (a, d) => `min(max((t-${a})/${d},0),1)`;
const eo = (a, d) => `(1-pow(1-${ease(a, d)},3))`;
const TIT_Y = 130, WIN = { x: 60, y: 470, w: 960, h: 1330 };
const CARD = { x: 100, y: 590, w: 880, h: 600 };
const LIST_Y = 1260, ROW = 56;

const fixos = (activo, previo, cmd, filasCard) => {
  const f = [];
  // título fijo
  f.push(`drawtext=fontfile='${FONT('segoeuib')}':text='MARKETING':fontsize=128:fontcolor=white:x=(w-tw)/2:y=${TIT_Y}`);
  f.push(`drawtext=fontfile='${FONT('segoeuib')}':text='HARNESS':fontsize=128:fontcolor=${ACC}:x=(w-tw)/2:y=${TIT_Y + 130}`);
  f.push(`drawtext=fontfile='${FONT('segoeui')}':text='${skills} skills   ·   ${agents} agentes   ·   ${contratos.length} contratos':fontsize=34:fontcolor=0x94a3b8:x=(w-tw)/2:y=${TIT_Y + 290}`);
  // ventana
  f.push(`drawbox=x=${WIN.x}:y=${WIN.y}:w=${WIN.w}:h=${WIN.h}:color=0x090d14@0.96:t=fill`);
  f.push(`drawbox=x=${WIN.x}:y=${WIN.y}:w=${WIN.w}:h=${WIN.h}:color=0x38bdf8@0.35:t=3`);
  f.push(`drawbox=x=${WIN.x}:y=${WIN.y}:w=${WIN.w}:h=54:color=0x151c2b:t=fill`);
  [['0xef4444', 0], ['0xeab308', 1], ['0x22c55e', 2]].forEach(([c, k]) => f.push(`drawbox=x=${WIN.x + 26 + k * 28}:y=${WIN.y + 20}:w=15:h=15:color=${c}:t=fill`));
  f.push(`drawtext=fontfile='${FONT('consola')}':text='harness - claude':fontsize=24:fontcolor=0x64748b:x=${WIN.x + 150}:y=${WIN.y + 15}`);
  writeFileSync(join(work, `c${tag(activo)}.txt`), cmd);
  f.push(`drawtext=fontfile='${FONT('consolab')}':textfile='c${tag(activo)}.txt':fontsize=30:fontcolor=0x4ade80:x=${WIN.x + 40}:y=${WIN.y + 80}`);
  // tarjeta de vista previa
  f.push(`drawbox=x=${CARD.x}:y=${CARD.y}:w=${CARD.w}:h=${CARD.h}:color=0x0f1623:t=fill`);
  f.push(`drawbox=x=${CARD.x}:y=${CARD.y}:w=6:h=${CARD.h}:color=${activo % 2 ? ACC : ACC2}:t=fill`);
  filasCard.forEach((l, k) => {
    writeFileSync(join(work, `k${tag(activo)}_${k}.txt`), l || ' ');
    const cabecera = k === 0;
    const fc = /^\$/.test(l) ? '0x4ade80' : cabecera ? (activo % 2 ? ACC : ACC2) : '0xe2e8f0';
    f.push(`drawtext=fontfile='${FONT(cabecera ? 'consolab' : 'consola')}':textfile='k${tag(activo)}_${k}.txt':fontsize=30:fontcolor=${fc}:x='${CARD.x + 36}+90*(1-${eo(0.12 + k * 0.05, 0.35)})':y=${CARD.y + 26 + k * 40}:alpha='${ease(0.12 + k * 0.05, 0.3)}'`);
  });
  // lista numerada con ítem activo resaltado; la barra baja del ítem anterior al nuevo en pasos cortos
  BLOQUES.forEach((b, k) => {
    const y = LIST_Y + k * ROW;
    const nombre = `${tag(k + 1)}   ${b.nombre}`;
    writeFileSync(join(work, `n${tag(k + 1)}.txt`), nombre);
    f.push(`drawtext=fontfile='${FONT('consola')}':textfile='n${tag(k + 1)}.txt':fontsize=32:fontcolor=${k < activo ? '0x64748b' : '0x334155'}:x=${CARD.x + 20}:y=${y + 9}`);
  });
  const yA = LIST_Y + (activo - 1) * ROW, yP = LIST_Y + (previo - 1) * ROW;
  const pasos = [0, 0.08, 0.16].map((t0, s) => ({ t0, y: Math.round(yP + (yA - yP) * [0.4, 0.8, 1][s]) }));
  const barras = previo === activo ? [{ t0: 0, y: yA }] : pasos;
  barras.forEach((p, s) => {
    const fin = s < barras.length - 1 ? `*lt(t,${barras[s + 1].t0})` : '';
    f.push(`drawbox=x=${CARD.x}:y=${p.y}:w=${CARD.w}:h=${ROW - 6}:color=${ACC}:t=fill:enable='gte(t,${p.t0})${fin}'`);
  });
  const nm = `${tag(activo)}   ${BLOQUES[activo - 1].nombre}`;
  writeFileSync(join(work, `a${tag(activo)}.txt`), nm);
  f.push(`drawtext=fontfile='${FONT('consolab')}':textfile='a${tag(activo)}.txt':fontsize=32:fontcolor=0x04111c:x=${CARD.x + 20}:y=${yA + 9}`);
  // barra de progreso
  f.push(`drawbox=x=${CARD.x}:y=${LIST_Y + BLOQUES.length * ROW + 40}:w=${CARD.w}:h=6:color=0x1e293b:t=fill`);
  f.push(`drawbox=x=${CARD.x}:y=${LIST_Y + BLOQUES.length * ROW + 40}:w=${Math.round((CARD.w * activo) / BLOQUES.length)}:h=6:color=${ACC}:t=fill`);
  return f;
};

const FONDO = `gradients=s=${W}x${H}:c0=0x04070a:c1=0x0a1a24:c2=0x070b12:x0=0:y0=0:x1=${W}:y1=${H}:n=3:speed=0.012:r=30`;
const clips = [];
const HOLD = 3.4;

// intro: título y comando
{
  const d = 2.6;
  const f = [
    `drawtext=fontfile='${FONT('segoeuib')}':text='MARKETING':fontsize=170:fontcolor=white:x=(w-tw)/2:y='760-70*(1-${eo(0.1, 0.7)})':alpha='${ease(0.1, 0.5)}'`,
    `drawtext=fontfile='${FONT('segoeuib')}':text='HARNESS':fontsize=170:fontcolor=${ACC}:x=(w-tw)/2:y='930-70*(1-${eo(0.3, 0.7)})':alpha='${ease(0.3, 0.5)}'`,
    `drawtext=fontfile='${FONT('segoeui')}':text='Un equipo de marketing para redes, dentro de Claude Code':fontsize=34:fontcolor=0x94a3b8:x=(w-tw)/2:y=1160:alpha='${ease(0.9, 0.5)}'`,
    `drawtext=fontfile='${FONT('consolab')}':text='$ claude plugin install marketing-core':fontsize=32:fontcolor=0x4ade80:x=(w-tw)/2:y=1290:alpha='${ease(1.3, 0.4)}'`,
  ].join(',');
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `${FONDO}:d=${d}`, '-vf', f, '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-an', join('slides', 's00.mp4')], { cwd: work });
  clips.push({ file: 's00', d });
}
// bloques
BLOQUES.forEach((b, i) => {
  const f = fixos(i + 1, i === 0 ? 1 : i, b.cmd, b.card.slice(0, 14)).join(',');
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `${FONDO}:d=${HOLD}`, '-vf', f, '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-an', join('slides', `s${tag(i + 1)}.mp4`)], { cwd: work });
  clips.push({ file: `s${tag(i + 1)}`, d: HOLD });
});
// cierre: llamado a probarlo
{
  const d = 4;
  const lineas = ['$ git clone github.com/MarBlanco/HarnessMarketing', '$ claude plugin marketplace add .', '', 'Apache-2.0 · licencias permisivas verificadas', 'Nada se publica sin tu aprobación'];
  lineas.forEach((l, k) => writeFileSync(join(work, `z${k}.txt`), l || ' '));
  const f = [
    `drawtext=fontfile='${FONT('segoeuib')}':text='PROBALO':fontsize=150:fontcolor=white:x=(w-tw)/2:y='360-60*(1-${eo(0.1, 0.6)})':alpha='${ease(0.1, 0.4)}'`,
    `drawtext=fontfile='${FONT('segoeuib')}':text='GRATIS Y ABIERTO':fontsize=84:fontcolor=${ACC}:x=(w-tw)/2:y='540-60*(1-${eo(0.3, 0.6)})':alpha='${ease(0.3, 0.4)}'`,
    `drawbox=x=${WIN.x}:y=760:w=${WIN.w}:h=520:color=0x090d14@0.96:t=fill:enable='gte(t,0.5)'`,
    `drawbox=x=${WIN.x}:y=760:w=${WIN.w}:h=520:color=0x38bdf8@0.45:t=3:enable='gte(t,0.5)'`,
    `drawbox=x=${WIN.x}:y=760:w=${WIN.w}:h=54:color=0x151c2b:t=fill:enable='gte(t,0.5)'`,
    ...[['0xef4444', 0], ['0xeab308', 1], ['0x22c55e', 2]].map(([c, k]) => `drawbox=x=${WIN.x + 26 + k * 28}:y=780:w=15:h=15:color=${c}:t=fill:enable='gte(t,0.5)'`),
    ...lineas.map((_, k) => `drawtext=fontfile='${FONT(k < 2 ? 'consolab' : 'consola')}':textfile='z${k}.txt':fontsize=${k < 2 ? 28 : 32}:fontcolor=${k < 2 ? '0x4ade80' : '0xe2e8f0'}:x=${WIN.x + 40}:y=${850 + k * 70}:enable='gte(t,${(0.8 + k * 0.35).toFixed(2)})'`),
  ].join(',');
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `${FONDO}:d=${d}`, '-vf', f, '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-an', join('slides', 's99.mp4')], { cwd: work });
  clips.push({ file: 's99', d });
}

// timeline: cortes secos entre bloques (el movimiento está dentro de cada bloque), sin audio
const t = newTimeline({ project: 'marketing-harness-demo', platform: 'reels' });
t.clips = clips.map((c, i) => ({ id: `b${i}`, type: 'video', src: `slides/${c.file}.mp4`, in: 0, out: c.d, fx: {} }));
t.audio = { music: null, ambience: false, sfx: [], loudness: -16 };
writeFileSync(join(work, 'timeline.json'), JSON.stringify(t, null, 2));
const r = spawnSync('node', [cli, 'render', join(work, 'timeline.json'), '--out', join(work, 'demo.mp4'), '--run', '--final'], { encoding: 'utf8', timeout: 900000, maxBuffer: 64 * 1024 * 1024 });
if (r.status !== 0) throw new Error(`render falló: ${(r.stderr || r.stdout).split('\n').slice(-8).join(' | ')}`);
const dest = join(root, 'docs', 'demo', 'demo.mp4');
// sin audio: se quita la pista y se recomprime (son pantallas casi fijas)
run('ffmpeg', ['-y', '-v', 'error', '-i', join(work, 'demo.mp4'), '-an', '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dest]);
console.log(`Listo: ${dest} (${clips.reduce((a, c) => a + c.d, 0).toFixed(1)} s, sin audio).`);
