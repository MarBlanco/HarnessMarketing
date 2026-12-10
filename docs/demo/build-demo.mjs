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
const W = 1080, H = 1920, CH = 45; // CH: ancho de la tarjeta en caracteres
const HOLD = 4.8, INTRO = 2.4, CIERRE = 4.8, TR = 0.4; // 4 y 2 compases a 100 BPM (2,4 s por compás): los cortes caen en el primer tiempo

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
const TIT_Y = 60, WIN = { x: 60, y: 330, w: 960, h: 1040 };
const CARD = { x: 100, y: 440, w: 880, h: 480 };
const LIST_Y = 950, ROW = 44;

const fixos = (activo, previo, cmd, filasCard) => {
  const f = [];
  // título fijo
  f.push(`drawtext=fontfile='${FONT('segoeuib')}':text='MARKETING':fontsize=104:fontcolor=white:x=(w-tw)/2:y=${TIT_Y}`);
  f.push(`drawtext=fontfile='${FONT('segoeuib')}':text='HARNESS':fontsize=104:fontcolor=${ACC}:x=(w-tw)/2:y=${TIT_Y + 108}`);
  f.push(`drawtext=fontfile='${FONT('segoeui')}':text='${skills} skills   ·   ${agents} agentes   ·   ${contratos.length} contratos':fontsize=34:fontcolor=0x94a3b8:x=(w-tw)/2:y=${TIT_Y + 230}`);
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
    f.push(`drawtext=fontfile='${FONT(cabecera ? 'consolab' : 'consola')}':textfile='k${tag(activo)}_${k}.txt':fontsize=30:fontcolor=${fc}:x='${CARD.x + 36}+90*(1-${eo(0.12 + k * 0.05, 0.35)})':y=${CARD.y + 20 + k * 38}:alpha='${ease(0.12 + k * 0.05, 0.3)}'`);
  });
  // lista numerada con ítem activo resaltado; la barra baja del ítem anterior al nuevo en pasos cortos
  BLOQUES.forEach((b, k) => {
    const y = LIST_Y + k * ROW;
    const nombre = `${tag(k + 1)}   ${b.nombre}`;
    writeFileSync(join(work, `n${tag(k + 1)}.txt`), nombre);
    f.push(`drawtext=fontfile='${FONT('consola')}':textfile='n${tag(k + 1)}.txt':fontsize=29:fontcolor=${k < activo ? '0x64748b' : '0x334155'}:x=${CARD.x + 20}:y=${y + 6}`);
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
  f.push(`drawtext=fontfile='${FONT('consolab')}':textfile='a${tag(activo)}.txt':fontsize=29:fontcolor=0x04111c:x=${CARD.x + 20}:y=${yA + 6}`);
  // barra de progreso
  f.push(`drawbox=x=${CARD.x}:y=${LIST_Y + BLOQUES.length * ROW + 22}:w=${CARD.w}:h=6:color=0x1e293b:t=fill`);
  f.push(`drawbox=x=${CARD.x}:y=${LIST_Y + BLOQUES.length * ROW + 22}:w=${Math.round((CARD.w * activo) / BLOQUES.length)}:h=6:color=${ACC}:t=fill`);
  return f;
};

const FONDO = `gradients=s=${W}x${H}:c0=0x04070a:c1=0x0a1a24:c2=0x070b12:x0=0:y0=0:x1=${W}:y1=${H}:n=3:speed=0.012:r=30`;
const clips = [];

// intro: título y comando
{
  const d = INTRO + TR;
  const f = [
    `drawtext=fontfile='${FONT('segoeuib')}':text='MARKETING':fontsize=170:fontcolor=white:x=(w-tw)/2:y='760-70*(1-${eo(0.1, 0.7)})':alpha='${ease(0.1, 0.5)}'`,
    `drawtext=fontfile='${FONT('segoeuib')}':text='HARNESS':fontsize=170:fontcolor=${ACC}:x=(w-tw)/2:y='930-70*(1-${eo(0.3, 0.7)})':alpha='${ease(0.3, 0.5)}'`,
    `drawtext=fontfile='${FONT('segoeui')}':text='Un equipo de marketing para redes, dentro de Claude Code':fontsize=34:fontcolor=0x94a3b8:x=(w-tw)/2:y=1160:alpha='${ease(0.9, 0.5)}'`,
    `drawtext=fontfile='${FONT('consolab')}':text='$ claude plugin install marketing-core':fontsize=32:fontcolor=0x4ade80:x=(w-tw)/2:y=1290:alpha='${ease(1.3, 0.4)}'`,
  ].join(',');
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `${FONDO}:d=${d}`, '-vf', f, '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-an', join('slides', 's00.mp4')], { cwd: work });
  clips.push({ file: 's00', d: INTRO });
}
// bloques
BLOQUES.forEach((b, i) => {
  const f = fixos(i + 1, i === 0 ? 1 : i, b.cmd, b.card.slice(0, 12)).join(',');
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `${FONDO}:d=${HOLD + TR}`, '-vf', f, '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-an', join('slides', `s${tag(i + 1)}.mp4`)], { cwd: work });
  clips.push({ file: `s${tag(i + 1)}`, d: HOLD });
});
// cierre: llamado a probarlo
{
  const d = CIERRE;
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

// timeline: transiciones suaves entre bloques, subtítulos, música original y efectos; sin voz
const total = clips.reduce((n, c) => n + c.d, 0);
const start = clips.map((_, i) => clips.slice(0, i).reduce((n, c) => n + c.d, 0));

// música original, generada con fórmulas de audio de ffmpeg (sin muestras ni licencias de terceros): La menor, Fa, Do, Sol a 100 BPM
{
  const B = 0.6, BAR = 2.4;
  const k = `mod(floor(t/${BAR}),4)`;
  const pick = (a, b, c, d) => `if(lt(${k},1),${a},if(lt(${k},2),${b},if(lt(${k},3),${c},${d})))`;
  const N = { n1: pick(220, 174.61, 261.63, 196), n2: pick(261.63, 220, 329.63, 246.94), n3: pick(329.63, 261.63, 392, 293.66), root: pick(110, 87.31, 130.81, 98) };
  const p = `mod(t,${BAR})/${BAR}`;
  const pad = `(sin(2*PI*${N.n1}*t)+sin(2*PI*${N.n2}*t)+sin(2*PI*${N.n3}*t)+0.6*sin(2*PI*${N.n1}*1.004*t))*0.05*pow(sin(PI*${p}),0.7)`;
  const bass = `sin(2*PI*${N.root}*t)*0.22*exp(-mod(t,0.3)*6)*gte(t,2.4)`;
  const tk = `mod(t,${B})`;
  const kick = `sin(2*PI*(42*${tk}+70*(1-exp(-30*${tk}))/30))*0.38*exp(-${tk}*10)*gte(t,4.8)`;
  const th = `mod(t+0.3,${B})`;
  const hat = `(random(0)*2-1)*0.045*exp(-${th}*45)*gte(t,4.8)`;
  const arpIdx = 'mod(floor(t/0.15),4)';
  const arpF = `(if(lt(${arpIdx},1),${N.n1},if(lt(${arpIdx},2),${N.n2},if(lt(${arpIdx},3),${N.n3},${N.n2})))*2)`;
  const arp = `sin(2*PI*${arpF}*t)*0.055*exp(-mod(t,0.15)*22)*gte(t,2.4)`;
  const expr = `${pad}+${bass}+${kick}+${hat}+${arp}`;
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `aevalsrc='${expr}|${expr}':s=48000:d=${(total + 1.5).toFixed(2)}`, '-af', `lowpass=f=9500,aecho=0.8:0.7:120:0.18,afade=t=out:st=${(total - 1.5).toFixed(2)}:d=2,alimiter=limit=0.8`, join(work, 'musica.wav')]);
}

const TRANS = ['fade', 'smoothleft', 'smoothleft', 'smoothleft', 'smoothleft', 'smoothleft', 'smoothleft', 'smoothleft', 'fade'];
const SFX = ['boom', 'whoosh', 'whoosh', 'whoosh', 'hit', 'whoosh', 'hit', 'whoosh', 'sparkle', 'sparkle'];
const SUBS = [
  ['Un equipo de marketing para redes', 'dentro de Claude Code'],
  ['Cada cliente es un archivo:', 'marca, voz, público e idioma'],
  ['Un contrato por cada formato de pieza'],
  ['Un revisor independiente', 'con ocho controles'],
  ['Nada se publica, envía ni gasta', 'sin tu aprobación'],
  ['Avisos en mensajes de venta', 'contacto previo inventado, presión'],
  ['Video gratis y local', 'este video se hizo así'],
  ['Investigación y medición', 'con fuentes verificables'],
  ['Todo se verifica antes de aceptarlo'],
  ['Código abierto, licencias permisivas', 'Probalo'],
];
const t = newTimeline({ project: 'marketing-harness-demo', platform: 'reels' });
t.clips = clips.map((c, i) => ({
  id: `b${i}`, type: 'video', src: `slides/${c.file}.mp4`, in: 0, out: Math.round((c.d + (i < clips.length - 1 ? TR : 0)) * 100) / 100, fx: { zoom: 'none' },
  ...(i > 0 ? { transition: { type: TRANS[i - 1], dur: TR } } : {}),
}));
t.captions = clips.flatMap((c, i) => {
  const partes = SUBS[i], d = (c.d - 0.5) / partes.length;
  return partes.map((q, j) => ({ start: Math.round((start[i] + 0.35 + j * d) * 100) / 100, end: Math.round((start[i] + 0.35 + (j + 1) * d - 0.1) * 100) / 100, text: q }));
});
t.style = { captions: { size: 52, highlightColor: '#38bdf8' } };
t.audio = {
  music: { src: 'musica.wav', volume: 0.6, duck: false, license: 'original: generada con ffmpeg (aevalsrc) en docs/demo/build-demo.mjs, Apache-2.0' },
  ambience: false, loudness: -16,
  sfx: clips.map((_, i) => ({ at: i === 0 ? 0.1 : Math.round((start[i] - 0.2) * 100) / 100, kind: SFX[i] })),
};
writeFileSync(join(work, 'timeline.json'), JSON.stringify(t, null, 2));
const r = spawnSync('node', [cli, 'render', join(work, 'timeline.json'), '--out', join(work, 'demo.mp4'), '--run', '--final'], { encoding: 'utf8', timeout: 900000, maxBuffer: 64 * 1024 * 1024 });
if (r.status !== 0) throw new Error(`render falló: ${(r.stderr || r.stdout).split('\n').slice(-8).join(' | ')}`);
const dest = join(root, 'docs', 'demo', 'demo.mp4');
// recompresión: son pantallas casi fijas; el audio es música y efectos, sin voz
run('ffmpeg', ['-y', '-v', 'error', '-i', join(work, 'demo.mp4'), '-c:a', 'aac', '-b:a', '96k', '-c:v', 'libx264', '-crf', '26', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dest]);
console.log(`Listo: ${dest} (${total.toFixed(1)} s, música y efectos, sin voz).`);
