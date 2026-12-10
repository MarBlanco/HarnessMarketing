#!/usr/bin/env node
// marketing-core · UserPromptSubmit: sugiere skills de redes sociales según el pedido (código propio). Determinista, sin modelo. No fuerza nada: el modelo decide si aplica.
import { readStdinJson } from './lib.mjs';

const C = 'marketing-social-craft';
const S = 'marketing-social';
const V = 'marketing-sales';
const R = 'marketing-research';

export const RULES = [
  { skill: `${S}:brand-dna`, why: 'ADN de marca desde su sitio web', re: /\b(adn de (la )?marca|brand dna|colores y tipografias de (la|su) (web|marca|pagina)|analiz(a|ar|ame) (el|la|su) (sitio|web|pagina) (de|del) (la )?(marca|cliente))\b/ },
  { skill: `${S}:campaign-concepts`, why: 'conceptos de campana para elegir', re: /\b(ideas de campana|conceptos de campana|propone(me|r)? (una |unas )?campanas?|que campana (hago|armamos|conviene))\b/ },
  { skill: `${S}:brand-onboarding`, why: 'perfil del cliente', re: /\b(nuevo cliente|alta de cliente|perfil de marca|onboarding de marca|brand\.json)\b/ },
  { skill: `marketing-video:video-producer`, why: 'producir o editar un video para redes', re: /\b(edit(a|ar|ame|en) (el |este |un |los |estos |mis )?(video|videos|reel|reels|clips)|(armame|armar|hace(me)?|haceme|crear?|producir) (un |el )?(video|reel|historia) (con|a partir de|de) (estas |mis |los |varios |unas )?(fotos|imagenes|videos|clips)|cortar (y unir|el video largo|este video)|unir (los |estos |varios )?(clips|videos)|montaje de (video|reel)|subtitulos? (para|del|de) (el |este |mi )?(video|reel)|timeline de (video|edicion)|sac(a|ar|ame) cortes de|videos? profesional(es)?)\b/ },
  { skill: `${S}:content-calendar`, why: 'calendario de contenido', re: /\b(calendario (de contenido|editorial)|grilla de contenido|plan semanal de posts)\b/ },
  { skill: `${C}:instagram-growth`, why: 'Instagram', re: /\b(instagram|reels?|stories|historias de ig)\b/ },
  { skill: `${C}:tiktok-growth`, why: 'TikTok', re: /\b(tiktok|tik tok)\b/ },
  { skill: `${C}:youtube-publishing-and-metadata`, why: 'YouTube', re: /\b(youtube|shorts|miniatura|thumbnail)\b/ },
  { skill: `${C}:facebook-strategy`, why: 'Facebook', re: /\b(facebook|fan ?page|pagina de facebook)\b/ },
  { skill: `${S}:whatsapp-messages`, why: 'WhatsApp', re: /\b(whatsapp|plantilla de whatsapp|mensaje masivo)\b/ },
  { skill: `${C}:hook-writer`, why: 'ganchos', re: /\b(gancho|ganchos|hook|hooks|primeros segundos)\b/ },
  { skill: `${C}:hashtag-strategy`, why: 'hashtags', re: /\b(hashtags?|etiquetas de busqueda)\b/ },
  { skill: `${C}:carousel-writer`, why: 'carruseles', re: /\b(carrusel(es)?|carousel)\b/ },
  { skill: `${C}:crisis-and-moderation`, why: 'crisis y moderación', re: /\b(crisis|comentario(s)? (ofensivo|negativo|toxico)|queja publica|troll|moderacion)\b/ },
  { skill: `${S}:community-replies`, why: 'respuestas a la comunidad', re: /\b(responder (comentarios|mensajes)|respuestas? a (comentarios|clientes|dm)|bandeja de (entrada|mensajes))\b/ },
  { skill: `${S}:social-sales-flow`, why: 'venta por redes de punta a punta', re: /\b(ventas? (por|en) redes|proceso de venta|atender (a )?(los )?leads|avanzar (la |las )?ventas?|seguimiento de (la )?venta|de punta a punta[^.]{0,40}vent)/ },
  { skill: `${C}:social-selling-and-dm`, why: 'venta por mensaje directo', re: /\b(vender por (dm|mensaje)|social selling|venta social|prospectar|mensaje directo de venta)\b/ },
  { skill: `${V}:handle-objection`, why: 'objeciones de venta', re: /\b(objecion(es)?|me dicen que es caro|no me convence)\b/ },
  { skill: `${V}:draft-outreach`, why: 'primer contacto de venta', re: /\b(primer contacto|outreach|mensaje frio|seguimiento de venta)\b/ },
  { skill: `${V}:lead-triage`, why: 'calificar leads', re: /\b(calificar leads?|puntuar leads?|leads? entrantes)\b/ },
  { skill: `${C}:lead-magnets-and-funnels`, why: 'embudos y captación', re: /\b(embudo|funnel|lead magnet|captacion de leads|captar clientes)\b/ },
  { skill: `${C}:ugc-and-influencer`, why: 'UGC e influencers', re: /\b(ugc|influencers?|creadores de contenido|colaboracion paga)\b/ },
  { skill: `${C}:analytics-and-reporting`, why: 'métricas', re: /\b(metricas|reporte (mensual|semanal)|alcance|engagement|rendimiento de (posts|contenido))\b/ },
  { skill: `${C}:experimentation-and-ab-testing`, why: 'pruebas A/B', re: /\b(prueba a\/b|a\/b test|test a\/b|experimento de contenido)\b/ },
  { skill: `${C}:competitor-analysis`, why: 'competencia', re: /\b(competencia|competidores|que hace la competencia|benchmark de redes)\b/ },
  { skill: `${R}:market-research`, why: 'investigación de mercado', re: /\b(investigacion de mercado|demanda|tendencias de mercado|publico objetivo)\b/ },
  { skill: `${V}:campaign-plan`, why: 'plan de campaña', re: /\b(campana|lanzamiento de producto|plan de campana)\b/ },
  { skill: `${S}:content-pipeline`, why: 'flujo completo de una pieza', re: /\b(preparar (la )?pieza|dejar lista (la )?pieza|de principio a fin|flujo completo de (la )?pieza|pieza lista para aprobar)\b/ },
  { skill: `${S}:authenticity-review`, why: 'tono genérico o de plantilla', re: /\b(suena a ia|suena a robot|suena generic[oa]|texto generic[oa]|humanizar|sin alma)\b/ },
  { skill: `marketing-sales:dark-pattern-check`, why: 'contadores, urgencia y precios', re: /\b(ultimas unidades|cuenta regresiva|contador|solo por hoy|oferta por tiempo limitado|escasez)\b/ },
  { skill: `${S}:content-autopsy`, why: 'autopsia de una pieza', re: /\b(autopsia|por que (funciono|fallo|rindio)|post ?mortem de (la )?pieza)\b/ },
  { skill: `${S}:performance-feedback`, why: 'aprendizajes de resultados', re: /\b(aprendizajes|retroalimentacion|que aprendimos|ciclo de mejora)\b/ },
  { skill: `${S}:postiz-publishing`, why: 'programar en Postiz', re: /\b(postiz|programar (las )?piezas aprobadas|cargar (el )?lote)\b/ },
  { skill: `marketing-intel:viral-finder`, why: 'buscar contenido viral', re: /\b(contenido viral|videos? virales?|viral(es)? del nicho|buscar (videos|referencias)|que esta funcionando en (el )?(nicho|rubro))\b/ },
  { skill: `marketing-intel:own-performance`, why: 'medir piezas propias', re: /\b(metricas (de|del) (mi|nuestro|su|la) (cuenta|panel)|que (reel|video|pieza|carrusel)s? (rindio|funciono|anduvo) mejor|rendimiento de (mis|nuestras|sus) (piezas|reels|videos|publicaciones)|medir (mis|nuestras|sus) (piezas|reels|videos))\b/ },
  { skill: `marketing-intel:sales-attribution`, why: 'atribuir ventas a piezas', re: /\b(atribuci(on|r)|de que (pieza|reel|video|publicacion) (vino|salio)|que (pieza|reel|video)s? (genera|generan|trae|traen) (ventas|consultas|mensajes|leads)|embudo (social|de ventas)|origen de (los |las )?(leads|consultas|conversaciones))\b/ },
  { skill: `marketing-intel:av-breakdown`, why: 'desarmar un video: gancho, cortes y llamado a la acción', re: /\b(cortes por minuto|ritmo (de|del) (los )?cortes|cuantos cortes|biblioteca de patrones|patrones de (mis|nuestros|sus) (videos|reels)|desarmar (mi|nuestro|el) (reel|video)|llamado a la accion (del|de mi|de este) (video|reel))\b/ },
  { skill: `marketing-intel:audience-insights`, why: 'qué pregunta y objeta la audiencia', re: /\b(que (pregunta|preguntan|objeta|objetan|piden) (la gente|la audiencia|los clientes|las personas|en los comentarios)|objeciones (de la audiencia|de los comentarios|mas frecuentes)|analizar (los |mis |nuestros )?(comentarios|mensajes)|preguntas frecuentes de (la )?audiencia|que necesita la audiencia)\b/ },
  { skill: `marketing-intel:learning-loop`, why: 'ciclo de hipótesis y aprendizaje', re: /\b(que aprendimos de (la tanda|las pruebas|los experimentos)|registrar (una )?hipotesis|plan de pruebas|ciclo de aprendizaje de (las )?(piezas|pruebas)|cerrar (la tanda|el experimento)|reglas? que (funciona|funcionan)|experimentos? del cliente)\b/ },
  { skill: `marketing-intel:business-intel`, why: 'margen, campañas y ventas del cliente', re: /\b(margen (por|de cada) producto|rentabilidad (por|de) (producto|campana)|que producto deja (mas )?margen|retorno de (la|una) campana|se pago la campana|cargar (las )?ventas del cliente|recompra de (los )?clientes|ticket mediano)\b/ },
  { skill: `marketing-intel:virality-score`, why: 'puntuar viralidad', re: /\b(puntuacion de viralidad|rendimiento relativo|ranking de videos|que tan viral)\b/ },
  { skill: `marketing-intel:video-analysis`, why: 'analizar un video', re: /\b(analizar (el |este )?video|por que funciono (este|ese) video|desarmar (el |este )?video)\b/ },
  { skill: `marketing-intel:competitor-radar`, why: 'radar de competidores', re: /\b(radar de competidores|publicaciones de (la )?competencia|patrones de (la )?competencia)\b/ },
  { skill: `marketing-intel:trend-radar`, why: 'tendencias emergentes', re: /\b(tendencias? emergentes?|radar de tendencias|que esta creciendo)\b/ },
  { skill: `marketing-intel:opportunity-generator`, why: 'oportunidades de contenido', re: /\b(oportunidades? de contenido|adaptar (este |el )?video|inspirarnos en)\b/ },
  { skill: `marketing-intel:content-library`, why: 'biblioteca de referencias', re: /\b(biblioteca de (contenido|referencias)|guardar (la )?referencia)\b/ },
  { skill: `${S}:content-review`, why: 'revisión antes de publicar', re: /\b(revisar (el )?(post|contenido|pieza)|antes de publicar|aprobar (el )?(post|contenido))\b/ },
];

const normalize = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

export function route(prompt) {
  const text = normalize(prompt);
  return RULES.filter((r) => r.re.test(text)).slice(0, 3);
}

async function main() {
  try {
    const input = await readStdinJson();
    const hits = route(input.prompt);
    if (hits.length) {
      const list = hits.map((h) => `${h.skill} (${h.why})`).join('; ');
      process.stdout.write(`[marketing] Capacidades relevantes para este pedido: ${list}. Si vas a escribir, planificar o revisar contenido en esa área, invocalas con la herramienta Skill; si el pedido no lo requiere, ignorá esta sugerencia. Nada se publica ni se envía sin aprobación humana.\n`);
    }
  } catch (err) {
    process.stderr.write(`marketing router: ${err.message}\n`);
  }
}

if (process.argv[1]?.endsWith('router.mjs')) await main();
