#!/usr/bin/env node
// Genera docs/demo/demo.mp4 con el propio módulo marketing-video: diapositivas con contenido real del repositorio (ffmpeg),
// locución sintética local (voces de Windows, ADR-032), subtítulos, transiciones, efectos de sonido sintetizados y render.
// Gratis y sin red. Requiere Windows, ffmpeg y ffprobe en el PATH.
// Uso: node docs/demo/build-demo.mjs [--work <carpeta de trabajo>]
// Todo lo que sale en pantalla se lee del repositorio o de comandos reales al correr el script: no se escribe a mano.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kokoroAvailable, speechRanges, synthesize, synthesizeKokoro } from '../../plugins/marketing-video/lib/voice.mjs';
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
const clip = (s, n = 54) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const ls = (d) => readdirSync(join(root, d));

// ---- datos reales del repositorio ----
const plugins = ls('plugins').filter((p) => existsSync(join(root, 'plugins', p, '.claude-plugin', 'plugin.json')) && existsSync(join(root, 'plugins', p, 'skills')));
const porPlugin = plugins.map((p) => [p, ls(`plugins/${p}/skills`).filter((s) => existsSync(join(root, 'plugins', p, 'skills', s, 'SKILL.md'))).length]);
const skills = porPlugin.reduce((n, [, c]) => n + c, 0);
const agents = ls('plugins').reduce((n, p) => n + (existsSync(join(root, 'plugins', p, 'agents')) ? ls(`plugins/${p}/agents`).filter((x) => x.endsWith('.md')).length : 0), 0);
const contratos = ls('contracts').filter((x) => /\.ya?ml$/.test(x));
const gates = read('plugins/marketing-social/skills/content-review/SKILL.md').split('\n').filter((l) => /^\d\. \*\*M\d/.test(l)).map((l) => clip(l.replace(/^\d\. \*\*(M\d) — ([^*]+)\*\*.*/, '$1  $2'), 50));
const brand = read('tenants/examples/tienda-regalos.json').split('\n').slice(1, 22).map((l) => clip(l.replace(/^ {2}/, ''), 52));
const guard = read('plugins/marketing-core/hooks/guard-publish.mjs').split('\n').slice(1, 6).map((l) => clip(l.replace(/^\/\/ ?/, ''), 70));
const cmds = read('plugins/marketing-video/bin/video.mjs').split('\n').filter((l) => /^\/\/\s+node bin\/video\.mjs (render|qc|voice|cover|publish-check|timeline style|review)\b/.test(l)).map((l) => clip(l.replace(/^\/\/\s+node bin\/video\.mjs /, '$ video ').replace(/\s{2,}.*/, ''), 66)).slice(0, 8);
const redes = ['Instagram', 'Facebook', 'TikTok', 'YouTube', 'WhatsApp', 'Threads', 'X', 'LinkedIn', 'Pinterest', 'Reddit'];
const out = (cmd, args) => { const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return `${r.stdout}\n${r.stderr}`; };
const ver = out('node', ['scripts/verify-all.mjs']).split('\n').map((l) => l.replace(/\x1b\[[0-9;]*m/g, '').trim()).filter(Boolean).slice(-9).map((l) => clip(l, 66));

const ESCENAS = [
  { titulo: ['Marketing-Harness'], lineas: ['Un equipo de marketing para redes,', 'dentro de Claude Code'], panel: ['$ claude plugin install marketing-core', '$ claude plugin install marketing-social', '$ claude plugin install marketing-video', '', ...porPlugin.map(([p, c]) => `${p.padEnd(24)}${String(c).padStart(3)} skills`)], voz: 'Marketing Harness: un equipo de marketing para redes sociales, dentro de Claude Code.', sfx: 'boom' },
  { titulo: ['El problema'], lineas: ['Vender, publicar y responder', 'consume horas y se hace con apuro'], panel: ['Cada red tiene su formato,', 'su tono y sus reglas:', '', ...redes.map((r) => `  · ${r}`)], voz: 'Vender, publicar y responder en redes consume horas, y casi siempre se hace con apuro.', sfx: 'whoosh' },
  { titulo: ['Qué trae'], lineas: [`${skills} skills · ${agents} agentes`, `${contratos.length} contratos por formato`], panel: ['contracts/', ...contratos.slice(0, 15).map((c) => `  ${c}`)], voz: `Trae ${skills} skills, ${agents} agentes y ${contratos.length} contratos, uno por cada formato de pieza.`, sfx: 'whoosh' },
  { titulo: ['Cada cliente', 'es un archivo'], lineas: ['Marca, voz, público, idioma y límites.', 'Nada queda fijo en el código.'], panel: ['tenants/examples/tienda-regalos.json', '', ...brand], voz: 'Cada cliente es un archivo: su marca, su voz, su público, su idioma y sus límites. Nada queda fijo en el código.', sfx: 'whoosh' },
  { titulo: ['Del borrador', 'a la aprobación'], lineas: ['Un revisor independiente controla', 'cada pieza antes de que la apruebes'], panel: ['content-review', '', ...gates], voz: 'Cada pieza se redacta, la revisa un revisor independiente con ocho controles, y recién después la aprobás vos.', sfx: 'whoosh' },
  { titulo: ['Nada sale', 'sin tu OK'], lineas: ['Publicar, enviar o gastar pide confirmación.', 'Lo hace cumplir un hook.'], panel: ['hooks/guard-publish.mjs', '', ...guard], voz: 'Nada se publica, se envía ni se gasta sin tu aprobación. Lo hace cumplir un hook, no solo una instrucción.', sfx: 'hit' },
  { titulo: ['Video gratis', 'y local'], lineas: ['Guion, edición, subtítulos, locución', 'y control de calidad. Este video se hizo así.'], panel: ['marketing-video', '', ...cmds], voz: 'También edita video, gratis y en tu computadora. Este mismo video se hizo con ese módulo.', sfx: 'sparkle' },
  { titulo: ['Código abierto'], lineas: ['Apache-2.0 · licencias permisivas', 'github.com/MarBlanco/HarnessMarketing'], panel: ['$ node scripts/verify-all.mjs', '', ...ver], voz: 'Es de código abierto, con licencias permisivas verificadas archivo por archivo. Probalo desde GitHub.', sfx: 'sparkle' },
];

const FONT = (n) => `C\\:/Windows/Fonts/${n}.ttf`;
const tag = (i) => String(i + 1).padStart(2, '0');

// 1) locución por escena: Kokoro si está instalado (mejor calidad), si no la voz de Windows
const KOKORO = kokoroAvailable();
console.log(`Motor de voz: ${KOKORO ? 'Kokoro (ef_dora)' : 'voz de Windows (Sabina)'}`);
const dur = [];
const wavs = ESCENAS.map((s, i) => {
  const f = join(work, `v${tag(i)}.wav`);
  if (KOKORO) synthesizeKokoro(s.voz, f, { voice: 'ef_dora', speed: 0.97 });
  else synthesize(s.voz, f, { voice: 'Microsoft Sabina Desktop', rate: 0 });
  dur.push(Math.round((Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).stdout) + 0.7) * 100) / 100);
  return f;
});
run('ffmpeg', ['-y', '-v', 'error', ...wavs.flatMap((w) => ['-i', w]), '-filter_complex',
  `${wavs.map((_, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${dur[i]},atrim=0:${dur[i]}[a${i}]`).join(';')};${wavs.map((_, i) => `[a${i}]`).join('')}concat=n=${wavs.length}:v=0:a=1[o]`,
  '-map', '[o]', join(work, 'voz.wav')]);

// 2) voz: postproceso para que suene menos seca (ecualización, compresión y una sala mínima)
const VOZ_FX = 'highpass=f=90,equalizer=f=180:t=q:w=1:g=2.5,equalizer=f=3200:t=q:w=1.2:g=2,equalizer=f=7000:t=q:w=1:g=-4,acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=3,aecho=0.85:0.9:55|110:0.18|0.10,lowpass=f=11000';
run('ffmpeg', ['-y', '-v', 'error', '-i', join(work, 'voz.wav'), '-af', VOZ_FX, join(work, 'voz_fx.wav')]);
const speech = speechRanges(join(work, 'voz.wav')); // tramos con voz, medidos sobre la voz limpia: la música baja solo ahí

// 3) música original, generada con fórmulas de audio de ffmpeg (sin muestras ni licencias de terceros): La menor, Fa, Do, Sol a 100 BPM
const total = dur.reduce((a, b) => a + b, 0) + 1.5;
const B = 0.6, BAR = 2.4; // un pulso y un compás de 4 pulsos
const k = `mod(floor(t/${BAR}),4)`;
const pick = (a, b, c, d) => `if(lt(${k},1),${a},if(lt(${k},2),${b},if(lt(${k},3),${c},${d})))`;
const N = { n1: pick(220, 174.61, 261.63, 196), n2: pick(261.63, 220, 329.63, 246.94), n3: pick(329.63, 261.63, 392, 293.66), root: pick(110, 87.31, 130.81, 98) };
const p = `mod(t,${BAR})/${BAR}`;
const pad = `(sin(2*PI*${N.n1}*t)+sin(2*PI*${N.n2}*t)+sin(2*PI*${N.n3}*t)+0.6*sin(2*PI*${N.n1}*1.004*t))*0.045*pow(sin(PI*${p}),0.7)`;
const bass = `sin(2*PI*${N.root}*t)*0.20*exp(-mod(t,0.3)*6)*gte(t,2.4)`;
const tk = `mod(t,${B})`;
const kick = `sin(2*PI*(42*${tk}+70*(1-exp(-30*${tk}))/30))*0.38*exp(-${tk}*10)*gte(t,4.8)`;
const th = `mod(t+0.3,${B})`;
const hat = `(random(0)*2-1)*0.045*exp(-${th}*45)*gte(t,4.8)`;
const arpIdx = 'mod(floor(t/0.15),4)';
const arpF = `(if(lt(${arpIdx},1),${N.n1},if(lt(${arpIdx},2),${N.n2},if(lt(${arpIdx},3),${N.n3},${N.n2})))*2)`;
const arp = `sin(2*PI*${arpF}*t)*0.05*exp(-mod(t,0.15)*22)*gte(t,2.4)`;
const expr = `${pad}+${bass}+${kick}+${hat}+${arp}`;
run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `aevalsrc='${expr}|${expr}':s=48000:d=${total.toFixed(2)}`, '-af', 'lowpass=f=9500,aecho=0.8:0.7:120:0.18,alimiter=limit=0.8', join(work, 'musica.wav')]);

// 4) escenas animadas: fondo en movimiento, títulos que entran, tarjeta tipo terminal que se escribe línea por línea
const ACENTOS = ['0x38bdf8', '0xa78bfa', '0x34d399', '0xfbbf24', '0xf472b6', '0xf87171', '0x22d3ee', '0x38bdf8'];
const ease = (a, d) => `min(max((t-${a})/${d},0),1)`;
const eo = (a, d) => `(1-pow(1-${ease(a, d)},3))`; // entrada suave
const TR = 0.5; // duración de cada transición
const largo = ESCENAS.map((_, i) => Math.round((dur[i] + (i < ESCENAS.length - 1 ? TR : 0)) * 100) / 100);
ESCENAS.forEach((s, i) => {
  const t = tag(i), ac = ACENTOS[i];
  writeFileSync(join(work, `t${t}.txt`), s.titulo.join('\n'));
  s.lineas.forEach((l, kk) => writeFileSync(join(work, `l${t}_${kk}.txt`), l));
  const rows = s.panel.slice(0, 17);
  rows.forEach((l, kk) => writeFileSync(join(work, `p${t}_${kk}.txt`), l || ' '));
  const big = i === 0;
  const f = [
    `drawbox=x=0:y=0:w=iw:h=12:color=${ac}:t=fill`,
    `drawbox=x=0:y=ih-8:w=iw*${(i + 1) / ESCENAS.length}:h=8:color=${ac}:t=fill`,
    `drawtext=fontfile='${FONT('segoeuib')}':text='MARKETING-HARNESS':fontsize=28:fontcolor=${ac}:x=90:y=70`,
    `drawtext=fontfile='${FONT('segoeuib')}':textfile='t${t}.txt':fontsize=${big ? 92 : 80}:line_spacing=10:fontcolor=white:x='90-120*(1-${eo(0.1, 0.6)})':y=${big ? 280 : 260}:alpha='${ease(0.1, 0.5)}'`,
    ...s.lineas.map((_, kk) => `drawtext=fontfile='${FONT('segoeui')}':textfile='l${t}_${kk}.txt':fontsize=40:fontcolor=0xcbd5e1:x='90-80*(1-${eo(0.45 + kk * 0.15, 0.6)})':y=${(s.titulo.length > 1 ? 520 : 440) + kk * 62}:alpha='${ease(0.45 + kk * 0.15, 0.5)}'`),
    `drawbox=x=1010:y=150:w=830:h=640:color=0x0a0f1d@0.95:t=fill:enable='gte(t,0.25)'`,
    `drawbox=x=1010:y=150:w=830:h=640:color=${ac}@0.6:t=3:enable='gte(t,0.25)'`,
    `drawbox=x=1010:y=150:w=830:h=46:color=0x1e293b:t=fill:enable='gte(t,0.25)'`,
    `drawbox=x=1034:y=167:w=14:h=14:color=0xef4444:t=fill:enable='gte(t,0.25)'`, `drawbox=x=1058:y=167:w=14:h=14:color=0xeab308:t=fill:enable='gte(t,0.25)'`, `drawbox=x=1082:y=167:w=14:h=14:color=0x22c55e:t=fill:enable='gte(t,0.25)'`,
    ...rows.map((l, kk) => `drawtext=fontfile='${FONT(kk === 0 ? 'consolab' : 'consola')}':textfile='p${t}_${kk}.txt':fontsize=25:fontcolor=${/^\$/.test(l) ? '0x4ade80' : /^Todo/.test(l) ? '0x4ade80' : kk === 0 ? ac : '0xe2e8f0'}:x=1040:y=${220 + kk * 33}:enable='gte(t,${(0.7 + kk * 0.13).toFixed(2)})'`),
    `drawtext=fontfile='${FONT('consolab')}':text='_':fontsize=25:fontcolor=${ac}:x=1040:y=${220 + Math.min(rows.length, 17) * 33}:enable='gte(t,${(0.7 + rows.length * 0.13).toFixed(2)})*lt(mod(t,0.8),0.4)'`,
  ].join(',');
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `gradients=s=1920x1080:c0=0x0b1020:c1=0x1e1b4b:c2=0x0f172a:x0=0:y0=0:x1=1920:y1=1080:n=3:speed=0.015:r=30:d=${largo[i]}`, '-vf', f, '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-an', join('slides', `s${t}.mp4`)], { cwd: work });
});

// 5) timeline: cada clip dura lo de su locución más la transición que lo une al siguiente, así la voz queda sincronizada
const TRANS = ['fade', 'smoothleft', 'smoothleft', 'smoothleft', 'smoothleft', 'smoothleft', 'fade'];
const t = newTimeline({ project: 'marketing-harness-demo', platform: 'horizontal' });
t.clips = ESCENAS.map((_, i) => ({
  id: `s${i + 1}`, type: 'video', src: `slides/s${tag(i)}.mp4`, in: 0, out: largo[i], fx: {},
  ...(i > 0 ? { transition: { type: TRANS[i - 1], dur: TR } } : {}),
}));
const start = dur.map((_, i) => dur.slice(0, i).reduce((a, b) => a + b, 0));
t.captions = ESCENAS.flatMap((s, i) => {
  const partes = s.voz.split(/(?<=[,.:])\s+/).filter(Boolean);
  const tot = partes.reduce((n, q) => n + q.length, 0);
  let a = start[i] + 0.15;
  return partes.map((q) => { const d = (dur[i] - 0.7) * (q.length / tot); const c = { start: Math.round(a * 100) / 100, end: Math.round((a + d) * 100) / 100, text: q.replace(/[.,:]$/, '') }; a += d; return c; });
});
t.style = { captions: { size: 44, highlightColor: '#38bdf8' } };
t.audio = {
  music: { src: 'musica.wav', volume: 0.55, duck: true, license: 'original: generada con ffmpeg (aevalsrc) en docs/demo/build-demo.mjs, Apache-2.0' },
  ambience: false, loudness: -16,
  voiceover: { src: 'voz_fx.wav', at: 0, synthetic: true, speech },
  // efectos suaves en cada corte (la música lleva el ritmo)
  sfx: ESCENAS.map((s, i) => ({ at: i === 0 ? 0.1 : Math.round((start[i] - 0.25) * 100) / 100, kind: s.sfx })),
};
writeFileSync(join(work, 'timeline.json'), JSON.stringify(t, null, 2));
const r = spawnSync('node', [cli, 'render', join(work, 'timeline.json'), '--out', join(work, 'demo.mp4'), '--run', '--final'], { encoding: 'utf8', timeout: 900000, maxBuffer: 64 * 1024 * 1024 });
if (r.status !== 0) throw new Error(`render falló: ${(r.stderr || r.stdout).split('\n').slice(-8).join(' | ')}`);
const dest = join(root, 'docs', 'demo', 'demo.mp4');
// recompresión: son diapositivas casi fijas, no hace falta el bitrate del render final
run('ffmpeg', ['-y', '-v', 'error', '-i', join(work, 'demo.mp4'), '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', dest]);
console.log(`Listo: ${dest} (${(dur.reduce((a, b) => a + b, 0)).toFixed(1)} s). Voz sintética: avisalo al publicarlo.`);
