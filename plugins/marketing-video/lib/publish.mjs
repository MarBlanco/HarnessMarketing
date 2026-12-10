// Checklist de publicación: junta lo que se puede medir (formato, volumen, negros, subtítulos, portada, música) y deja explícito
// lo que solo puede confirmar una persona. No publica ni envía nada (ADR-002, hook guard-publish): termina en «pendiente de aprobación».
import { checkCaptions } from './captions.mjs';
import { getProfile } from './profiles.mjs';

// Estados: ok (medido y bien) · falla (medido y mal: bloquea) · revisar (medido, conviene mirarlo) · manual (solo una persona lo confirma)
const item = (id, estado, texto) => ({ id, estado, texto });

// Puntos que no se pueden medir: la persona los confirma uno por uno antes de aprobar.
export const MANUAL = [
  ['M1', 'Coherente con la marca y la voz del cliente (brand.json).'],
  ['M2', 'Cada cifra, promesa o dato tiene fuente o es dato confirmado por el cliente; nada inventado.'],
  ['M3', 'Sin urgencia, escasez ni testimonios inventados.'],
  ['M4', 'Cumplimiento: lo revisa una persona calificada; este harness no lo certifica.'],
  ['personas', 'Personas identificables, menores o terceros: consentimiento confirmado por el cliente.'],
  ['derechos', 'Imágenes, clips y fuentes con origen y licencia anotados.'],
  ['divulgacion', 'Divulgación comercial y etiqueta de contenido generado o alterado, si corresponde en la plataforma.'],
  ['visto', 'Se miró y se escuchó el video entero (las mediciones no reemplazan verlo y oírlo).'],
  ['texto-post', 'Descripción, hashtags y llamado a la acción revisados; límites de la plataforma verificados (no están verificados aquí).'],
];

export function buildChecklist({ qc, platform = 'reels', timeline = null, cover = null, target = -14 }) {
  const prof = getProfile(platform);
  const out = [];
  const info = qc.info;

  out.push(info.kind === 'video' ? item('video', 'ok', 'El archivo tiene video.') : item('video', 'falla', 'El archivo no tiene video.'));
  out.push(info.width === prof.width && info.height === prof.height
    ? item('formato', 'ok', `Formato ${info.width}x${info.height}, el del perfil ${platform}.`)
    : item('formato', 'revisar', `Formato ${info.width}x${info.height}; el perfil ${platform} usa ${prof.width}x${prof.height}.`));
  out.push(!info.videoCodec || info.videoCodec === 'h264' ? item('codec', 'ok', 'Códec H.264.') : item('codec', 'revisar', `Códec ${info.videoCodec}; H.264 es el recomendado.`));
  if (prof.maxSeconds) {
    out.push(info.duration <= prof.maxSeconds
      ? item('duracion', 'ok', `Dura ${info.duration} s; máximo ${prof.maxSeconds} s (${prof.verificado ? 'verificado' : 'no verificado'}).`)
      : item('duracion', 'falla', `Dura ${info.duration} s; supera el máximo de ${prof.maxSeconds} s.`));
  } else out.push(item('duracion', 'revisar', `Dura ${info.duration} s; el máximo de ${platform} no está verificado aquí: confirmarlo en la documentación oficial.`));

  if (!info.hasAudio) out.push(item('audio', 'revisar', 'Sin pista de audio.'));
  else if (qc.loudness) {
    const l = qc.loudness;
    out.push(Math.abs(l.integrated - target) <= 2 ? item('volumen', 'ok', `Volumen ${l.integrated} LUFS (objetivo ${target} ±2).`) : item('volumen', 'revisar', `Volumen ${l.integrated} LUFS; objetivo ${target} ±2.`));
    out.push(l.truePeak <= -1 ? item('pico', 'ok', `Pico real ${l.truePeak} dBTP.`) : item('pico', 'falla', `Pico real ${l.truePeak} dBTP: riesgo de distorsión al recomprimir.`));
  }
  out.push(qc.black.length ? item('negros', 'revisar', `Negros en ${qc.black.map((b) => `${b.start}-${b.end} s`).join(', ')}.`) : item('negros', 'ok', 'Sin negros inesperados.'));
  out.push(qc.frozen.length ? item('congelado', 'revisar', `Imagen congelada en ${qc.frozen.map((b) => `${b.start}-${b.end} s`).join(', ')} (puede ser intencional).`) : item('congelado', 'ok', 'Sin imagen congelada.'));

  if (timeline) {
    const caps = timeline.captions ?? [];
    if (!caps.length) out.push(item('subtitulos', 'revisar', 'Sin subtítulos ni texto en pantalla: la mayoría mira sin sonido.'));
    else {
      const w = checkCaptions(caps);
      out.push(w.length ? item('subtitulos', 'revisar', `Subtítulos con avisos: ${w.join('; ')}.`) : item('subtitulos', 'ok', `${caps.length} bloques de texto sin avisos de lectura.`));
      const first = Math.min(...caps.map((c) => c.start));
      out.push(first <= 1.5 ? item('gancho', 'ok', `Texto de apertura a los ${first} s.`) : item('gancho', 'revisar', `El primer texto aparece a los ${first} s: el gancho llega tarde.`));
    }
    const music = timeline.audio?.music;
    const vo = timeline.audio?.voiceover;
    if (vo) out.push(item('voz', 'manual', vo.synthetic ? `Locución con voz sintética (${vo.src}): rotularla como contenido generado donde la plataforma lo pida y confirmar que el uso de la voz está permitido.` : `Locución (${vo.src}): confirmar que la persona que habla dio su consentimiento para este uso.`));
    out.push(music ? item('musica', 'manual', `Música (${music.src}): confirmar licencia y uso permitido en la plataforma.`) : item('musica', 'ok', 'Sin música de terceros (efectos sintetizados propios).'));
  }

  if (cover === null) out.push(item('portada', 'revisar', 'Sin portada: generarla con `cover` y elegir una.'));
  else if (!cover.exists) out.push(item('portada', 'falla', `La portada ${cover.path} no existe.`));
  else {
    const ratio = cover.width / cover.height, vr = info.width / info.height;
    out.push(Math.abs(ratio - vr) < 0.02 ? item('portada', 'ok', `Portada ${cover.width}x${cover.height}, misma proporción que el video.`) : item('portada', 'revisar', `Portada ${cover.width}x${cover.height}; el video es ${info.width}x${info.height}.`));
  }

  for (const [id, texto] of MANUAL) out.push(item(id, 'manual', texto));
  return out;
}

export function checklistStatus(items) {
  const falla = items.filter((i) => i.estado === 'falla').length;
  const revisar = items.filter((i) => i.estado === 'revisar').length;
  const manual = items.filter((i) => i.estado === 'manual').length;
  return { falla, revisar, manual, listo: falla === 0 };
}

const MARK = { ok: '[x]', falla: '[!]', revisar: '[?]', manual: '[ ]' };
export function renderChecklist(items, { platform, video } = {}) {
  const s = checklistStatus(items);
  const lines = [`# Checklist de publicación${video ? `: ${video}` : ''}${platform ? ` (${platform})` : ''}`, ''];
  for (const [titulo, estados] of [['Medido: bien', ['ok']], ['Medido: falla (bloquea)', ['falla']], ['Medido: conviene revisar', ['revisar']], ['Solo una persona lo confirma', ['manual']]]) {
    const xs = items.filter((i) => estados.includes(i.estado));
    if (!xs.length) continue;
    lines.push(`## ${titulo}`, ...xs.map((i) => `- ${MARK[i.estado]} ${i.texto}`), '');
  }
  lines.push(s.falla ? `**No está listo:** ${s.falla} falla(s) para corregir.` : `**Sin fallas medidas.** Quedan ${s.revisar} para revisar y ${s.manual} para confirmar. Estado: pendiente de aprobación humana; este harness no publica.`);
  return lines.join('\n');
}
