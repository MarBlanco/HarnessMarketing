// Perfiles de salida por plataforma. Solo lo marcado «verificado» sale de documentación oficial leída (ver
// plugins/marketing-social/skills/short-video-script/references/short-video.md). Lo demás es convención de la industria:
// verificar cada trimestre antes de prometerlo a un cliente.
export const PROFILES = {
  reels: { width: 1080, height: 1920, fps: 30, maxSeconds: null, fuente: 'Instagram: duración máxima por API no verificada aquí; convención 9:16 1080x1920', verificado: false },
  tiktok: { width: 1080, height: 1920, fps: 30, maxSeconds: 180, fuente: 'TikTok Content Posting API (media transfer): 3 min para todos los creadores; algunos 5 o 10; consultar max_video_post_duration_sec del creador; fps 23-60; lado 360-4096 px', verificado: true },
  shorts: { width: 1080, height: 1920, fps: 30, maxSeconds: 180, fuente: 'Ayuda de YouTube: Shorts hasta 3 min (consultado 2026-12-05)', verificado: true },
  stories: { width: 1080, height: 1920, fps: 30, maxSeconds: null, fuente: 'Convención 9:16; duración no verificada aquí', verificado: false },
  feed: { width: 1080, height: 1350, fps: 30, maxSeconds: null, fuente: 'Convención 4:5 para feed; no verificado aquí', verificado: false },
  horizontal: { width: 1920, height: 1080, fps: 30, maxSeconds: null, fuente: 'Convención 16:9', verificado: false },
};

// Zona segura inferior estimada para subtítulos en 9:16 (la interfaz de cada app tapa botones y texto). Convención, no dato oficial.
export const SAFE_BOTTOM_RATIO = 0.2;
// Por plataforma: TikTok y Reels tapan más abajo (descripción, sonido, botones). Estimación editorial, no dato oficial: verificar cada trimestre.
export const SAFE_BOTTOM_BY_PLATFORM = { tiktok: 0.26, reels: 0.22, shorts: 0.22, stories: 0.2, feed: 0.1, horizontal: 0.1 };
export const safeBottom = (platform) => SAFE_BOTTOM_BY_PLATFORM[platform] ?? SAFE_BOTTOM_RATIO;

export function getProfile(name) {
  const p = PROFILES[name];
  if (!p) throw new Error(`plataforma desconocida: ${name} (válidas: ${Object.keys(PROFILES).join(', ')})`);
  return { name, ...p };
}
