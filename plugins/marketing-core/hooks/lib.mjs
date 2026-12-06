// marketing-core · utilidades compartidas por los hooks (código propio, derivado del harness de SaaS).
export async function readStdinJson() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  return raw.trim() ? JSON.parse(raw) : {};
}

// Último componente de una ruta con separadores de Windows y POSIX, igual en cualquier plataforma.
export const leaf = (p) => String(p ?? '').split(/[\\/]+/).filter(Boolean).pop() ?? '';

const ENV_SAFE = /^\.env\.(example|sample|template|dist|defaults)$/i;

// Archivos de secretos y de credenciales de redes: nunca se leen ni se editan.
export function isSecretPath(p) {
  if (!p) return false;
  const name = leaf(String(p).replace(/[\\/]+$/, ''));
  if (/^\.env(\..+)?$/i.test(name)) return !ENV_SAFE.test(name);
  if (/\.(pem|key|p12|pfx|jks|keystore)$/i.test(name)) return true;
  if (/^id_(rsa|dsa|ecdsa|ed25519)$/i.test(name)) return true;
  if (/(^|[._-])(client_secret|credentials?|tokens?|secrets?)([._-].*)?\.json$/i.test(name)) return true;
  return name === '.credentials.json' || name === '.netrc' || name === '.pgpass';
}

// Un identificador de cliente solo admite minúsculas, números y guiones (evita rutas fuera de tenants/).
export const isTenantId = (s) => typeof s === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);
