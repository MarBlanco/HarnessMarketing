#!/usr/bin/env node
// Incorpora material de terceros SIN modificarlo: copia byte a byte desde un clon fijado en su
// commit y escribe third-party.manifest.json (origen, commit, licencia y sha256 por archivo).
// Uso: node scripts/vendor.mjs <carpeta-de-clones> <repo-propio>   (clones: kwp/ y sms/ en su commit fijado; repo-propio: otro harness del autor, Apache-2.0)
// Solo lectura sobre los clones; escribe en plugins/ y en third-party.manifest.json.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const clones = resolve(process.argv[2] ?? '');
const ownRoot = resolve(process.argv[3] ?? '');
if (!process.argv[2] || !process.argv[3] || !existsSync(clones) || !existsSync(ownRoot)) {
  console.error('Uso: node scripts/vendor.mjs <carpeta-de-clones> <repo-propio>');
  process.exit(2);
}

const KWP = { name: 'anthropics/knowledge-work-plugins', url: 'https://github.com/anthropics/knowledge-work-plugins', commit: '93a4bd1e3f6d2fcdb8a826e036fe4a2c2fa006c6', dir: 'kwp' };
const MSK = { name: 'grayskripko/marketing-skills (plugins/marketing-psychology)', url: 'https://github.com/grayskripko/marketing-skills', commit: '887b162a57562ea72969e17d53a287af17960725', dir: 'ms' };
const CHS = { name: 'coreyhaines31/marketingskills', url: 'https://github.com/coreyhaines31/marketingskills', commit: 'e3c5fbbd53ff1d45fd9e868025a78f23064383e3', dir: 'chs' };
const OWN = { name: 'harness-propio-del-autor (copia de trabajo sobre 4165563e574e16ad800b2c830f7b9c92f70b106c)', url: 'https://github.com/MarBlanco/ClaudeCode-agentes-skills', commit: '4165563e574e16ad800b2c830f7b9c92f70b106c', dir: '' };
const SMS = { name: 'social-media-skills/skills', url: 'https://github.com/social-media-skills/skills', commit: '6e30eeb2f6736bda8683b6bbaa674af3641d7945', dir: 'sms' };

const list = (d) => readdirSync(d).filter((x) => statSync(join(d, x)).isDirectory());
const SALES = ['draft-outreach', 'lead-triage', 'handle-objection', 'competitive-intelligence', 'create-an-asset', 'account-research', 'close-plan', 'customer-voice', 'win-loss-review'];
// performance-report ya existe como skill propia; seo-audit es SEO web (fuera de alcance).
const MARKETING = ['brand-review', 'campaign-plan', 'competitive-brief', 'content-creation', 'draft-content', 'email-sequence'];

const units = [];
// Cada unidad: de dónde, adónde, licencia y archivo de licencia.
for (const n of list(join(clones, SMS.dir, 'skills'))) {
  units.push({ src: SMS, from: `skills/${n}`, to: `plugins/marketing-social-craft/skills/${n}`, license: 'MIT', licenseFrom: 'LICENSE', licenseTo: 'plugins/marketing-social-craft/LICENSE', copyright: 'Frank Heijdenrijk' });
}
for (const n of SALES) units.push({ src: KWP, from: `sales/skills/${n}`, to: `plugins/marketing-sales/skills/${n}`, license: 'Apache-2.0', licenseFrom: 'sales/LICENSE', licenseTo: 'plugins/marketing-sales/licenses/apache-2.0-anthropic-knowledge-work-plugins.txt', copyright: 'Anthropic, PBC (según el repositorio de origen)' });
for (const n of MARKETING) units.push({ src: KWP, from: `marketing/skills/${n}`, to: `plugins/marketing-sales/skills/${n}`, license: 'Apache-2.0', licenseFrom: 'marketing/LICENSE', licenseTo: 'plugins/marketing-sales/licenses/apache-2.0-anthropic-knowledge-work-plugins.txt', copyright: 'Anthropic, PBC (según el repositorio de origen)' });
const BV = 'partner-built/brand-voice';
for (const n of list(join(clones, KWP.dir, BV, 'skills'))) units.push({ src: KWP, from: `${BV}/skills/${n}`, to: `plugins/marketing-sales/skills/${n}`, license: 'MIT', licenseFrom: `${BV}/LICENSE`, licenseTo: 'plugins/marketing-sales/licenses/mit-tribe-ai-brand-voice.txt', copyright: 'Tribe AI' });
for (const f of readdirSync(join(clones, KWP.dir, BV, 'agents'))) units.push({ src: KWP, from: `${BV}/agents/${f}`, to: `plugins/marketing-sales/agents/${f}`, license: 'MIT', licenseFrom: `${BV}/LICENSE`, licenseTo: 'plugins/marketing-sales/licenses/mit-tribe-ai-brand-voice.txt', copyright: 'Tribe AI', file: true });
for (const f of readdirSync(join(clones, KWP.dir, BV, 'commands'))) units.push({ src: KWP, from: `${BV}/commands/${f}`, to: `plugins/marketing-sales/commands/${f}`, license: 'MIT', licenseFrom: `${BV}/LICENSE`, licenseTo: 'plugins/marketing-sales/licenses/mit-tribe-ai-brand-voice.txt', copyright: 'Tribe AI', file: true });

// --- Prioridad Anthropic (ADR-007): todo lo oficial útil para vender por redes, sin modificar ---
const AP = 'Anthropic, PBC (según el repositorio de origen)';
const ANTH = (from, to, area, extra = {}) => units.push({ src: KWP, from, to, license: 'Apache-2.0', licenseFrom: area + '/LICENSE', licenseTo: 'plugins/' + to.split('/')[1] + '/licenses/apache-2.0-anthropic-knowledge-work-plugins.txt', copyright: AP, ...extra });
const already = new Set([...SALES, ...MARKETING]);
for (const n of list(join(clones, KWP.dir, 'sales/skills'))) if (!already.has(n)) ANTH('sales/skills/' + n, 'plugins/marketing-sales/skills/' + n, 'sales');
for (const n of ['performance-report', 'seo-audit']) ANTH('marketing/skills/' + n, 'plugins/marketing-sales/skills/' + n, 'marketing');
for (const n of list(join(clones, KWP.dir, 'customer-support/skills'))) ANTH('customer-support/skills/' + n, 'plugins/marketing-sales/skills/' + n, 'customer-support');
// statistical-analysis y validate-data ya vienen en marketing-research (copia del harness propio).
// Conectores oficiales: copia de referencia, sin activar (el .mcp.json activo es propio y curado).
for (const a of ['marketing', 'sales', 'customer-support']) {
  ANTH(a + '/.mcp.json', 'plugins/marketing-sales/connectors/' + a + '.mcp.json', a, { file: true });
  ANTH(a + '/CONNECTORS.md', 'plugins/marketing-sales/connectors/' + a + '.CONNECTORS.md', a, { file: true });
}


// --- Marketing Psychology (MIT; licencia del propio plugin, la raíz del repo no tiene LICENSE en ese commit) ---
for (const n of list(join(clones, MSK.dir, 'plugins/marketing-psychology/skills'))) units.push({ src: MSK, from: `plugins/marketing-psychology/skills/${n}`, to: `plugins/marketing-sales/skills/${n}`, license: 'MIT', licenseFrom: 'plugins/marketing-psychology/LICENSE', licenseTo: 'plugins/marketing-sales/licenses/mit-marketing-psychology.txt', copyright: 'Sergey Skripko' });

// --- Otro harness del autor (Apache-2.0, código del usuario; los terceros dentro conservan su LICENSE en el árbol) ---
const OWNLIC = { license: 'Apache-2.0 (propio; terceros internos con su licencia en el árbol)', copyright: 'Martin Blanco' };
const own = (from, to, extra = {}) => units.push({ src: OWN, root: ownRoot, from, to, ...OWNLIC, licenseFrom: 'LICENSE', licenseTo: 'plugins/' + to.split('/')[1] + '/licenses/apache-2.0-harness-propio.txt', ...extra });
own('plugins/harness-research', 'plugins/marketing-research', { exclude: ['.claude-plugin', 'skills/campaign-plan', 'skills/competitive-brief'] });
for (const n of ['design-loop', 'frontend-design', 'web-design-guidelines', 'seo', 'playwright-cli', 'chrome-devtools', 'web-qa', 'qa-explore']) own('plugins/harness-web/skills/' + n, 'plugins/marketing-web/skills/' + n);
own('plugins/harness-web/agents/qa-explorer.md', 'plugins/marketing-web/agents/qa-explorer.md', { file: true });
own('plugins/harness-web/scripts', 'plugins/marketing-web/scripts');
// ADR-012: las skills y agentes de código (plan, work, review, spec, docs, code-reviewer, qa-verifier) no se incorporan; viven en harness-core.
for (const n of ['memory-policy']) own('plugins/harness-core/skills/' + n, 'plugins/marketing-core/skills/' + n);

// Datos de Anthropic: después del bloque propio, que reemplaza la carpeta entera de marketing-research.
for (const n of ['analyze', 'explore-data', 'create-viz', 'data-visualization', 'build-dashboard']) ANTH('data/skills/' + n, 'plugins/marketing-research/skills/' + n, 'data');

// ADR-027: skills MIT de coreyhaines31/marketingskills que cubren huecos de redes (WhatsApp/SMS, referidos, ofertas, prensa).
for (const n of ['sms', 'referrals', 'offers', 'public-relations']) units.push({ src: CHS, from: `skills/${n}`, to: `plugins/marketing-sales/skills/${n}`, license: 'MIT', licenseFrom: 'LICENSE', licenseTo: 'plugins/marketing-sales/licenses/mit-marketingskills.txt', copyright: 'Corey Haines' });

// ADR-026: poda por alcance (solo redes sociales). Se omiten al regenerar: CRM, reuniones, soporte, datos genéricos y duplicados.
const OMIT = new Set([...'crm-hygiene-check log-activity update-opportunity pipeline-review team-pipeline forecast deal-review deal-signals deal-advance-gap deal-slip-scenario renewal-radar rep-context daily-briefing end-of-day weekly-wrap schedule-meeting call-prep call-summary account-plan account-tiering account-context route-lead ticket-triage kb-article inbox-sweep expansion-whitespace customer-health stakeholder-map setup draft-response customer-research seo-audit performance-report content-creation draft-content'.split(' ').map((n) => `plugins/marketing-sales/skills/${n}`), ...'analyze explore-data create-viz data-visualization build-dashboard'.split(' ').map((n) => `plugins/marketing-research/skills/${n}`), 'plugins/marketing-social-craft/skills/content-calendar']);
for (let i = units.length - 1; i >= 0; i--) if (OMIT.has(units[i].to)) units.splice(i, 1);

const sha = (p) => { let b = readFileSync(p); if (!/\.(png|jpe?g|gif|pdf|woff2?)$/i.test(p)) b = Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'); return createHash('sha256').update(b).digest('hex'); }; // hash sin depender de CRLF/LF (git normaliza finales de línea)
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));

const manifest = { $comment: 'Generado por scripts/vendor.mjs. Todo lo listado es copia byte a byte del commit fijado. Lo verifica scripts/check-consistency.mjs.', schema: 1, sources: { [KWP.name]: { url: KWP.url, commit: KWP.commit }, [CHS.name]: { url: CHS.url, commit: CHS.commit }, [SMS.name]: { url: SMS.url, commit: SMS.commit }, [MSK.name]: { url: MSK.url, commit: MSK.commit }, [OWN.name]: { url: OWN.url, commit: OWN.commit } }, items: [] };
const copiedLicenses = new Set();
for (const u of units) {
  const base = u.root ?? join(clones, u.src.dir);
  const from = join(base, u.from);
  const to = join(repo, u.to);
  if (!existsSync(from)) throw new Error(`no existe en el origen: ${u.from}`);
  const keepPj = join(to, '.claude-plugin', 'plugin.json');
  const kept = existsSync(keepPj) ? readFileSync(keepPj) : null; // el plugin.json es propio: se conserva al recopiar
  rmSync(to, { recursive: true, force: true });
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true, filter: (s) => !(u.exclude ?? []).some((x) => relative(from, s).split(sep).join('/') === x) });
  if (kept) { mkdirSync(dirname(keepPj), { recursive: true }); writeFileSync(keepPj, kept); }
  const files = (u.file ? [to] : walk(to)).filter((f) => relative(repo, f).split(sep).join('/') !== `${u.to}/.claude-plugin/plugin.json`).map((f) => ({ path: relative(repo, f).split('\\').join('/'), sha256: sha(f) })).sort((a, b) => a.path.localeCompare(b.path));
  const lt = join(repo, u.licenseTo);
  if (!copiedLicenses.has(u.licenseTo)) {
    mkdirSync(dirname(lt), { recursive: true });
    cpSync(join(base, u.licenseFrom), lt);
    copiedLicenses.add(u.licenseTo);
  }
  manifest.items.push({ source: u.src.name, commit: u.src.commit, from: u.from, to: u.to, license: u.license, copyright: u.copyright, licenseFile: u.licenseTo, licenseSha256: sha(lt), files });
}
writeFileSync(join(repo, 'third-party.manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`OK: ${manifest.items.length} unidades, ${manifest.items.reduce((n, i) => n + i.files.length, 0)} archivos`);
