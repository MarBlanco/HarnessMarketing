// Efectos de sonido sintetizados con ffmpeg (filtros lavfi): gratis, sin descargas, sin licencias de terceros.
// Son efectos simples (no una librería de estudio). Música: no se genera; ver MUSIC_SOURCES.
export const SFX = {
  whoosh: { dur: 0.7, src: 'anoisesrc=d=0.7:c=pink:a=0.6', fx: 'highpass=f=400,lowpass=f=6000,afade=t=in:d=0.35,afade=t=out:st=0.35:d=0.35,volume=0.9' },
  pop: { dur: 0.15, src: 'sine=f=900:d=0.15', fx: 'afade=t=out:st=0.02:d=0.13,volume=0.8' },
  click: { dur: 0.06, src: 'anoisesrc=d=0.06:c=white:a=0.8', fx: 'highpass=f=2000,afade=t=out:st=0.01:d=0.05,volume=0.6' },
  hit: { dur: 0.5, src: 'sine=f=70:d=0.5', fx: 'afade=t=out:st=0.05:d=0.45,volume=1.4' },
  boom: { dur: 0.9, src: 'sine=f=48:d=0.9', fx: 'afade=t=out:st=0.04:d=0.86,lowpass=f=160,volume=1.6' },
  glitch: { dur: 0.25, src: 'anoisesrc=d=0.25:c=white:a=0.7', fx: "highpass=f=1500,tremolo=f=40:d=1,afade=t=out:st=0.05:d=0.2,volume=0.6" },
  sparkle: { dur: 0.6, src: 'sine=f=2600:d=0.6', fx: "tremolo=f=18:d=0.8,afade=t=out:st=0.05:d=0.55,volume=0.35" },
  riser: { dur: 1.5, src: 'anoisesrc=d=1.5:c=pink:a=0.5', fx: 'highpass=f=600,afade=t=in:d=1.4,volume=0.8' },
};

// Entrada lavfi completa para un efecto, lista para usar como -f lavfi -i <devuelto>.
export function sfxInput(kind) {
  const s = SFX[kind];
  if (!s) throw new Error(`efecto desconocido: ${kind} (válidos: ${Object.keys(SFX).join(', ')})`);
  return s.src;
}
export const sfxFilter = (kind) => `${SFX[kind].fx},aresample=48000,aformat=channel_layouts=stereo`;

// Colchón sonoro sintético (acorde suave con trémolo): sirve de base si no hay música con licencia.
export const AMBIENT_BED = { src: 'sine=f=110:d=600', note: 'tono grave suave; para un colchón real conviene música con licencia' };

// Dónde buscar música y sonidos con licencia libre o gratuita. NO está verificada la licencia vigente de cada sitio:
// leer la licencia de cada pista antes de usarla y anotarla en audio.music.license. La responsabilidad es de quien publica.
export const MUSIC_SOURCES = [
  { nombre: 'Free Music Archive', url: 'https://freemusicarchive.org', nota: 'cada pista trae su licencia (varias CC); revisar si exige atribución o prohíbe uso comercial' },
  { nombre: 'Biblioteca de audio de YouTube', url: 'https://studio.youtube.com', nota: 'pensada para YouTube; no asumir que vale para otras plataformas' },
  { nombre: 'Freesound', url: 'https://freesound.org', nota: 'efectos de sonido; cada archivo declara su licencia (CC0, CC-BY u otras)' },
  { nombre: 'Biblioteca de sonidos de la propia app de la plataforma', url: '', nota: 'audios de TikTok o Instagram se usan dentro de la app; las cuentas de empresa suelen tener restricciones (TikTok: regla no verificada aquí)' },
];
