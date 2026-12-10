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
import { synthesize } from '../../plugins/marketing-video/lib/voice.mjs';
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

// 1) locución por escena
const dur = [];
const wavs = ESCENAS.map((s, i) => {
  const f = join(work, `v${tag(i)}.wav`);
  synthesize(s.voz, f, { voice: 'Microsoft Sabina Desktop', rate: 0 });
  dur.push(Math.round((Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).stdout) + 0.7) * 100) / 100);
  return f;
});
const TR = 0.5; // duración de cada transición
run('ffmpeg', ['-y', '-v', 'error', ...wavs.flatMap((w) => ['-i', w]), '-filter_complex',
  `${wavs.map((_, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${dur[i]},atrim=0:${dur[i]}[a${i}]`).join(';')};${wavs.map((_, i) => `[a${i}]`).join('')}concat=n=${wavs.length}:v=0:a=1[o]`,
  '-map', '[o]', join(work, 'voz.wav')]);

// 2) diapositivas: título y bajada a la izquierda, tarjeta tipo terminal con contenido real a la derecha
ESCENAS.forEach((s, i) => {
  const t = tag(i);
  writeFileSync(join(work, `t${t}.txt`), s.titulo.join('\n'));
  s.lineas.forEach((l, k) => writeFileSync(join(work, `l${t}_${k}.txt`), l));
  const rows = s.panel.slice(0, 17);
  rows.forEach((l, k) => writeFileSync(join(work, `p${t}_${k}.txt`), l || ' '));
  const big = i === 0;
  const f = [
    `drawbox=x=0:y=0:w=iw:h=12:color=0x38bdf8:t=fill`,
    `drawbox=x=0:y=ih-8:w=iw*${(i + 1) / ESCENAS.length}:h=8:color=0x38bdf8:t=fill`,
    `drawtext=fontfile='${FONT('segoeuib')}':text='MARKETING-HARNESS':fontsize=28:fontcolor=0x38bdf8:x=90:y=70`,
    `drawtext=fontfile='${FONT('segoeuib')}':textfile='t${t}.txt':fontsize=${big ? 92 : 80}:line_spacing=10:fontcolor=white:x=90:y=${big ? 280 : 260}`,
    ...s.lineas.map((_, k) => `drawtext=fontfile='${FONT('segoeui')}':textfile='l${t}_${k}.txt':fontsize=40:fontcolor=0xcbd5e1:x=90:y=${(s.titulo.length > 1 ? 520 : 440) + k * 62}`),
    // tarjeta
    `drawbox=x=1010:y=150:w=830:h=640:color=0x0a0f1d@0.95:t=fill`,
    `drawbox=x=1010:y=150:w=830:h=640:color=0x38bdf8@0.55:t=3`,
    `drawbox=x=1010:y=150:w=830:h=46:color=0x1e293b:t=fill`,
    `drawbox=x=1034:y=167:w=14:h=14:color=0xef4444:t=fill`, `drawbox=x=1058:y=167:w=14:h=14:color=0xeab308:t=fill`, `drawbox=x=1082:y=167:w=14:h=14:color=0x22c55e:t=fill`,
    ...rows.map((l, k) => `drawtext=fontfile='${FONT(k === 0 ? 'consolab' : 'consola')}':textfile='p${t}_${k}.txt':fontsize=25:fontcolor=${/^\$|^Todo/.test(l) ? '0x4ade80' : k === 0 ? '0x38bdf8' : '0xe2e8f0'}:x=1040:y=${220 + k * 33}`),
  ].join(',');
  run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'gradients=s=1920x1080:c0=0x0f172a:c1=0x1e1b4b:x0=0:y0=0:x1=1920:y1=1080:d=1:n=2', '-frames:v', '1', '-vf', f, join('slides', `s${t}.png`)], { cwd: work });
});

// 3) timeline: cada clip dura lo de su locución más la transición que lo une al siguiente, así la voz queda sincronizada
const TRANS = ['fade', 'smoothleft', 'whipleft', 'slideup', 'smoothright', 'whipleft', 'fade'];
const t = newTimeline({ project: 'marketing-harness-demo', platform: 'horizontal' });
t.clips = ESCENAS.map((_, i) => ({
  id: `s${i + 1}`, type: 'image', src: `slides/s${tag(i)}.png`, duration: Math.round((dur[i] + (i < ESCENAS.length - 1 ? TR : 0)) * 100) / 100,
  fx: { zoom: i % 2 ? 'out' : 'in', grade: 'cine' },
  ...(i > 0 ? { transition: { type: TRANS[i - 1], dur: TR } } : {}),
}));
const start = dur.map((_, i) => dur.slice(0, i).reduce((a, b) => a + b, 0));
t.captions = ESCENAS.flatMap((s, i) => {
  const partes = s.voz.split(/(?<=[,.:])\s+/).filter(Boolean);
  const total = partes.reduce((n, p) => n + p.length, 0);
  let a = start[i] + 0.15;
  return partes.map((p) => { const d = (dur[i] - 0.7) * (p.length / total); const c = { start: Math.round(a * 100) / 100, end: Math.round((a + d) * 100) / 100, text: p.replace(/[.,:]$/, '') }; a += d; return c; });
});
t.style = { captions: { size: 44, highlightColor: '#38bdf8' } };
t.audio = { music: null, ambience: false, loudness: -16, voiceover: { src: 'voz.wav', at: 0, synthetic: true }, sfx: ESCENAS.map((s, i) => (i === 0 ? { at: 0.1, kind: s.sfx } : { at: Math.round((start[i] - 0.2) * 100) / 100, kind: s.sfx })) };
writeFileSync(join(work, 'timeline.json'), JSON.stringify(t, null, 2));
const r = spawnSync('node', [cli, 'render', join(work, 'timeline.json'), '--out', join(work, 'demo.mp4'), '--run', '--final'], { encoding: 'utf8', timeout: 900000, maxBuffer: 64 * 1024 * 1024 });
if (r.status !== 0) throw new Error(`render falló: ${(r.stderr || r.stdout).split('\n').slice(-8).join(' | ')}`);
const dest = join(root, 'docs', 'demo', 'demo.mp4');
// recompresión: son diapositivas casi fijas, no hace falta el bitrate del render final
run('ffmpeg', ['-y', '-v', 'error', '-i', join(work, 'demo.mp4'), '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', dest]);
console.log(`Listo: ${dest} (${(dur.reduce((a, b) => a + b, 0)).toFixed(1)} s). Voz sintética: avisalo al publicarlo.`);
