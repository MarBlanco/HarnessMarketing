// timeline.json -> argumentos de ffmpeg. Por defecto SOLO se imprime el comando (un humano lo corre); el CLI tiene --run opcional.
// Conserva el audio original de cada clip, ajusta imágenes con movimiento (Ken Burns), transiciones reales, punch-in,
// gradación simple, subtítulos quemados, música con ducking, efectos sintetizados y normalización de volumen.
import { resolve } from 'node:path';
import { WHIPS } from './timeline.mjs';
import { clipDuration, totalDuration } from './timeline.mjs';
import { round } from './util.mjs';
import { probe } from './catalog.mjs';
import { sfxFilter, sfxInput } from './sounds.mjs';

const GRADE = {
  none: '',
  warm: 'eq=contrast=1.06:saturation=1.15,colorbalance=rs=0.04:bs=-0.04',
  cool: 'eq=contrast=1.06:saturation=1.05,colorbalance=rs=-0.04:bs=0.05',
  contrast: 'eq=contrast=1.15:saturation=1.1',
  mono: 'hue=s=0,eq=contrast=1.1',
  // sombras frías (verde azulado) y luces cálidas: el look «teal & orange» de cine y publicidad
  teal: "curves=all='0/0 0.25/0.22 0.5/0.5 0.75/0.79 1/1',eq=saturation=1.1,colorbalance=rs=-0.06:gs=0.01:bs=0.07:rh=0.07:bh=-0.06",
  // curva en S suave + saturación y tinte cálido en luces: aspecto «de cine» parejo entre tomas distintas
  // luz de estudio: sombras levantadas, contraste limpio, blancos neutros y piel natural (sin tinte ni viñeta)
  studio: "curves=all='0/0.02 0.25/0.24 0.5/0.52 0.75/0.78 1/0.98',colortemperature=temperature=6300,eq=contrast=1.04:saturation=1.06",
  cine: "curves=all='0/0 0.25/0.21 0.5/0.5 0.75/0.8 1/1',eq=saturation=1.12,colorbalance=rs=0.03:bs=-0.03",
};

function videoFit(W, H, fit) {
  if (fit === 'blur') return [`split[bga][fga];[bga]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=25:3[bg];[fga]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2`];
  return [`scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`];
}

// Devuelve { args, cwd, filter, duration, inputs }. baseDir resuelve rutas relativas de los clips.
// Modo liviano (por defecto en el CLI): baja la resolución de salida, usa pocos hilos y un preset rápido para no saturar la PC.
// `lite: { width: 720 }` recalcula el alto con la proporción del timeline; `lite: null` renderiza a la resolución completa.
// Ruta de un .cube para el filtro lut3d: separadores / y los dos puntos de la unidad escapados.
const lutPath = (p) => resolve(p).replace(/\\/g, '/').replace(/:/g, '\\:');
// Cambiar al modificar la imagen que produce el render: invalida los intermedios guardados (.seg) para que no queden viejos.
export const RENDER_REV = 8;
const even = (n) => Math.max(2, Math.round(n / 2) * 2);

// segment: true => solo el video del primer clip, sin audio, en un archivo intermedio (render por etapas: un clip por vez, poca memoria).
export function buildRender(t, { baseDir = '.', out = 'salida.mp4', ass = null, verifyFiles = true, lite = null, preset, crf, segment = false } = {}) {
  const fps = lite?.fps ?? t.fps;
  const W = lite ? even(lite.width) : t.width;
  const H = lite ? even((lite.width * t.height) / t.width) : t.height;
  const pr = preset ?? (lite ? 'veryfast' : 'medium');
  const q = crf ?? (lite ? (lite.crf ?? 28) : 18);
  const abs = (p) => (verifyFiles ? probe(resolve(baseDir, p)).path : resolve(baseDir, p));
  const args = ['-hide_banner', '-y', ...(lite ? ['-threads', String(lite.threads ?? 2), '-filter_threads', '1', '-filter_complex_threads', '1'] : [])];
  const inputs = [];
  const f = [];
  const vf = []; // filtros de video por clip (el modo segmento solo usa estos)

  t.clips.forEach((c, i) => {
    const d = clipDuration(c);
    // Los videos se leen con búsqueda en la entrada (-ss/-t): no se decodifica lo que se descarta.
    if (c.type === 'video') args.push('-ss', String(c.in), '-t', String(round(c.out - c.in)));
    args.push('-protocol_whitelist', 'file', '-i', abs(c.src));
    inputs.push(c.src);
    const fx = c.fx ?? {};
    const chain = [];
    if (c.type === 'image') {
      const N = Math.max(1, Math.round(d * fps));
      const z = fx.zoom ?? 'in';
      const pe = `(on/${N})`, ee = `${pe}*${pe}*(3-2*${pe})`;
      const zexpr = z === 'out' ? `1.2-0.2*${ee}` : z === 'none' ? '1' : `1+0.2*${ee}`;
      const BW = even(W * 1.5), BH = even(H * 1.5);
      chain.push(`scale=${BW}:${BH}:force_original_aspect_ratio=increase,crop=${BW}:${BH}`);
      chain.push(`zoompan=z='${zexpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${N}:s=${W}x${H}:fps=${fps}`);
    } else {
      chain.push('setpts=PTS-STARTPTS');
      if (fx.reverse) chain.push('reverse', 'setpts=PTS-STARTPTS'); // reverse guarda el clip entero en memoria: solo para tomas cortas
      const r = c.ramp;
      if (r && r.from > 0 && r.to > 0 && r.from !== r.to) {
        // rampa de velocidad: de r.from a r.to dentro de la misma toma (velocidad lineal en el tiempo de entrada)
        const D = round(c.out - c.in), a = r.from, b = r.to;
        chain.push(`setpts='(${D}/(${b}-${a}))*log((${a}+(${b}-${a})*(PTS-STARTPTS)*TB/${D})/${a})/TB'`);
      } else if (c.speed && c.speed !== 1) chain.push(`setpts=PTS/${c.speed}`);
      if (c.hold) chain.push(`tpad=stop_mode=clone:stop_duration=${c.hold}`);
      // Grabación de pantalla: recorte a la región de interés (fracciones del cuadro de origen) antes de ajustar al formato de salida.
      if (fx.focus) chain.push(`crop=iw*${fx.focus.w}:ih*${fx.focus.h}:iw*${fx.focus.x}:ih*${fx.focus.y}`);
      chain.push(...videoFit(W, H, fx.fit));
      if (fx.stabilize) chain.push('deshake=rx=32:ry=32:edge=mirror');
      if (fx.handheld) chain.push(`crop=iw*0.96:ih*0.96:x='(iw-ow)/2*(1+sin(t*2.3))':y='(ih-oh)/2*(1+sin(t*1.7+1))',scale=${W}:${H}`);
      if (fx.zoom && fx.zoom !== 'none') {
        // acercamiento o alejamiento suave sobre el tamaño de salida, sin ampliar antes a 2x (lo que agotaba la memoria)
        const N = Math.max(1, Math.round(d * fps));
        const p = `(on/${N})`, e3 = `${p}*${p}*(3-2*${p})`; // suavizado (smoothstep): arranca y frena sin tirones
        const g = fx.zoom === 'out' ? `1.12-0.12*${e3}` : `1+0.12*${e3}`;
        chain.push(`zoompan=z='${g}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=${fps}`);
      }
    }
    // Resaltado de clics: marco amarillo de 0,6 s centrado en el punto (fracciones del cuadro de salida, después del ajuste).
    if (c.type === 'video' && fx.clicks) for (const k of fx.clicks) chain.push(`drawbox=x=iw*${k.x}-iw*0.045:y=ih*${k.y}-iw*0.045:w=iw*0.09:h=iw*0.09:color=yellow@0.75:t=6:enable='between(t,${k.at},${round(k.at + 0.6)})'`);
    if (fx.sharpen) chain.push('unsharp=5:5:0.9:5:5:0.0');
    if (fx.punch) chain.push(`crop=iw/1.15:ih/1.15,scale=${W}:${H}`);
    if (fx.match && (fx.match.b || fx.match.s !== 1)) chain.push(`eq=brightness=${fx.match.b}:saturation=${fx.match.s}`);
    if (fx.match && (fx.match.r || fx.match.bl)) chain.push(`colorbalance=rm=${fx.match.r ?? 0}:bm=${fx.match.bl ?? 0}`); // balance de blancos hacia la mediana de las tomas
    if (fx.clarity) chain.push('unsharp=13:13:0.5:13:13:0.0'); // claridad: contraste local sin halos duros
    if (fx.lut) chain.push(`lut3d=file=${lutPath(resolve(baseDir, fx.lut))}`);
    if (fx.grade && GRADE[fx.grade]) chain.push(GRADE[fx.grade]);
    if (fx.glitch) chain.push("rgbashift=rh=10:bh=-10:gv=4:enable='lt(mod(t,1.1),0.1)'");
    if (fx.vignette) chain.push('vignette=angle=PI/5');
    if (fx.pulse !== undefined && fx.pulse !== false) {
      // parpadeo de luz: sube el brillo y vuelve en ~0.25 s (cierre o golpe de ritmo); true = cerca del final del clip
      const at = fx.pulse === true ? Math.max(0.2, round(d - 0.9)) : fx.pulse;
      chain.push(`eq=brightness='0.28*exp(-((t-${at})*(t-${at}))/0.012)':eval=frame`);
    }
    if (fx.grain) chain.push('noise=alls=7:allf=t');
    chain.push('setsar=1', `fps=${fps}`);
    let src = `[${i}:v]`;
    if (fx.leak) {
      // luz que se cuela (light leak): degradado cálido mezclado en «screen» en RGB (en YUV el croma se corre y la imagen queda magenta)
      const op = fx.leak === true ? 0.5 : fx.leak; // paleta apagada: con «screen» suma un resplandor cálido sin lavar la imagen
      f.push(`${src}${chain.join(',')},format=gbrp[b${i}]`, `gradients=s=${W}x${H}:r=${fps}:d=${round(d + 0.1)}:c0=0x3a1e08:c1=0x4a2410:x0=0:y0=0:x1=${W}:y1=${H}:speed=0.04,format=gbrp[lk${i}]`, `[b${i}][lk${i}]blend=all_mode=screen:all_opacity=${op}[l${i}]`);
      vf.push(...f.splice(-3));
      chain.length = 0; src = `[l${i}]`;
    }
    // destello blanco corto al entrar (golpe de ritmo en un corte), típico de edición de redes
    if (fx.flash) chain.push('fade=t=in:st=0:d=0.14:color=white');
    chain.push('format=yuv420p');
    // los filtros con split necesitan etiquetas: si el primer elemento ya las trae, se une con comas igual (ffmpeg lo admite en una cadena)
    vf.push(`${src}${chain.join(',')}[v${i}]`);
    const hasAudio = c.type === 'video' && c.hasAudio !== false && !c.mute && !c.ramp && !c.hold;
    if (hasAudio) {
      const a = ['asetpts=PTS-STARTPTS'];
      if (c.speed && c.speed !== 1) a.push(`atempo=${c.speed}`);
      a.push('aresample=48000', 'aformat=channel_layouts=stereo');
      f.push(`[${i}:a]${a.join(',')}[a${i}]`);
    } else f.push(`anullsrc=r=48000:cl=stereo,atrim=0:${round(d)}[a${i}]`);
  });

  if (segment) {
    const d0 = clipDuration(t.clips[0]);
    const filter = vf.join(';\n');
    args.push('-filter_complex', filter, '-map', '[v0]', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(fps), '-t', String(round(d0)), out);
    return { args, filter, duration: d0, inputs };
  }

  f.unshift(...vf);
  // Encadenado: concat para cortes, xfade/acrossfade para transiciones.
  let cv = 'v0', ca = 'a0', curDur = clipDuration(t.clips[0]);
  for (let i = 1; i < t.clips.length; i++) {
    const c = t.clips[i];
    const d = clipDuration(c);
    const tr = c.transition;
    if (tr && tr.type !== 'cut') {
      const dur = round(Math.min(tr.dur ?? 0.4, d, curDur));
      const off = round(curDur - dur);
      if (WHIPS[tr.type]) {
        // whip: deslizamiento rápido con desenfoque horizontal solo mientras dura la transición
        f.push(`[${cv}][v${i}]xfade=transition=${WHIPS[tr.type]}:duration=${dur}:offset=${off}[xw${i}]`, `[xw${i}]gblur=sigma=${tr.type === 'whipup' ? 0 : 28}:sigmaV=${tr.type === 'whipup' ? 28 : 0}:steps=2:enable='between(t,${off},${round(off + dur)})'[vx${i}]`);
      } else f.push(`[${cv}][v${i}]xfade=transition=${tr.type}:duration=${dur}:offset=${off}[vx${i}]`);
      f.push(`[${ca}][a${i}]acrossfade=d=${dur}[ax${i}]`);
      curDur += d - dur;
    } else {
      f.push(`[${cv}][${ca}][v${i}][a${i}]concat=n=2:v=1:a=1[vc${i}][ax${i}]`);
      // concat devuelve base de tiempo 1/1000000; xfade exige la misma en ambas entradas, así que se normaliza a 1/fps
      f.push(`[vc${i}]fps=${fps},settb=1/${fps}[vx${i}]`);
      curDur += d;
    }
    cv = `vx${i}`; ca = `ax${i}`;
  }
  const total = totalDuration(t);
  let vlabel = cv;
  if (ass) { f.push(`[${cv}]ass=${ass}[vsub]`); vlabel = 'vsub'; }

  // Audio: voz/clips + música con ducking + efectos.
  let idx = t.clips.length;
  const mix = [];
  let voice = ca;
  const vo = t.audio?.voiceover;
  const music = t.audio?.music;
  if (vo) {
    // Locución: se suma al audio de los clips. Con música, esta combinación no baja la música sola (un sidechain sobre la mezcla traba el
    // grafo de ffmpeg; la música baja con audio.voiceover.speech o se exige duck false).
    if (t.audio?.denoise) { f.push(`[${voice}]afftdn=nf=-25[dn0]`); voice = 'dn0'; }
    args.push('-protocol_whitelist', 'file', '-i', abs(vo.src));
    const vi = idx++;
    const at = Math.round((vo.at ?? 0) * 1000);
    f.push(`[${vi}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${vo.volume ?? 1},adelay=${at}|${at},apad=whole_dur=${round(total)},atrim=0:${round(total)}[vn]`, `[${voice}][vn]amix=inputs=2:duration=first:dropout_transition=0:weights='1 1'[cvo]`);
    voice = 'cvo';
  }
  if (music) {
    args.push('-protocol_whitelist', 'file', '-stream_loop', '-1', '-i', abs(music.src));
    const mi = idx++;
    f.push(`[${mi}:a]atrim=0:${round(total)},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=${music.volume ?? 0.25},afade=t=in:d=0.5,afade=t=out:st=${round(Math.max(0, total - 1.2))}:d=1.2[m0]`);
    if (vo && vo.speech && music.duck !== false) {
      // la música baja a un quinto mientras habla la locución (tramos medidos con `voice --ranges`; sin sidechain)
      const at = vo.at ?? 0;
      const inSpeech = vo.speech.map(([s, e]) => `between(t,${round(at + s - 0.1)},${round(at + e + 0.15)})`).join('+');
      f.push(`[m0]volume='if(gt(${inSpeech},0),0.2,1)':eval=frame[md]`);
      mix.push('md');
    } else if (music.duck !== false && !vo) {
      f.push(`[${ca}]asplit=2[vo][vsc]`, `[m0][vsc]sidechaincompress=threshold=0.04:ratio=8:attack=20:release=350[md]`);
      voice = 'vo'; mix.push('md');
    } else mix.push('m0');
  }
  (t.audio?.sfx ?? []).forEach((s, k) => {
    args.push('-f', 'lavfi', '-i', sfxInput(s.kind));
    const si = idx++;
    const ms = Math.round(s.at * 1000);
    f.push(`[${si}:a]${sfxFilter(s.kind)},adelay=${ms}|${ms}[s${k}]`);
    mix.push(`s${k}`);
  });
  // fondo de ambiente muy bajo cuando no hay música: tapa los silencios totales entre efectos (suena a sala, no a corte)
  if (!music && t.audio?.ambience !== false) {
    args.push('-f', 'lavfi', '-i', `anoisesrc=d=${round(total + 1)}:c=brown:a=0.5`);
    const ai = idx++;
    f.push(`[${ai}:a]lowpass=f=900,highpass=f=80,volume=0.035,afade=t=in:d=0.5,afade=t=out:st=${round(Math.max(0, total - 1))}:d=1[amb]`);
    mix.push('amb');
  }
  if (t.audio?.denoise && voice === ca && !vo) { f.push(`[${voice}]afftdn=nf=-25[dn]`); voice = 'dn'; }
  let alabel = voice;
  if (mix.length) {
    f.push(`[${voice}]${mix.map((m) => `[${m}]`).join('')}amix=inputs=${mix.length + 1}:duration=first:dropout_transition=0:weights='${['1', ...mix.map((m) => (m.startsWith('s') ? '0.7' : '1'))].join(' ')}'[mix]`);
    alabel = 'mix';
  }
  f.push(`[${alabel}]loudnorm=I=${t.audio?.loudness ?? -14}:TP=-2.5:LRA=11,alimiter=limit=0.56:level=disabled[aout]`);

  const filter = f.join(';\n');
  args.push('-filter_complex', filter, '-map', `[${vlabel}]`, '-map', '[aout]',
    '-c:v', 'libx264', '-preset', pr, '-crf', String(q), '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-t', String(round(total)), out);
  return { args, filter, duration: total, inputs };
}

// Comando listo para pegar en una terminal. Todo argumento no trivial va entre comillas simples (sin expansión de $, comillas
// invertidas ni !): en POSIX la comilla simple se escapa como '\'' y en PowerShell se duplica. Así una ruta con metacaracteres no ejecuta nada.
export function quoteForShell(args, shell = process.platform === 'win32' ? 'powershell' : 'posix') {
  const safe = /^[\w./:=@%+,-]+$/;
  const q = (a) => {
    const s = String(a);
    if (safe.test(s)) return s;
    return shell === 'powershell' ? `'${s.replace(/['‘’‚‛]/g, (c) => c + c)}'` : `'${s.replace(/'/g, `'\\''`)}'`;
  };
  return args.map(q).join(' ');
}
