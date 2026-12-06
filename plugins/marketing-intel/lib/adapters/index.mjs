// marketing-intel · contrato común de los adaptadores de fuente. El resto del sistema solo conoce esta forma.
// Un adaptador: { id, platforms[], capabilities{ search, getByIds, channelBaseline, comments, transcript },
//                 retentionDays (número, o null si no hay límite conocido), quota() } y los métodos que declare.
export const CAPABILITIES = ['search', 'getByIds', 'channelBaseline', 'comments', 'transcript'];

export function assertAdapter(a) {
  const problems = [];
  if (!a || typeof a.id !== 'string' || !a.id) problems.push('falta id');
  if (!Array.isArray(a?.platforms) || !a.platforms.length) problems.push('faltan platforms');
  if (!a?.capabilities || typeof a.capabilities !== 'object') problems.push('faltan capabilities');
  else {
    for (const c of CAPABILITIES) {
      if (typeof a.capabilities[c] !== 'boolean') problems.push(`capabilities.${c} debe ser booleano`);
      else if (a.capabilities[c] && typeof a[c] !== 'function') problems.push(`declara ${c} pero no lo implementa`);
    }
  }
  if (!('retentionDays' in (a ?? {}))) problems.push('falta retentionDays');
  if (typeof a?.quota !== 'function') problems.push('falta quota()');
  if (problems.length) throw new Error(`adaptador inválido (${a?.id ?? '?'}): ${problems.join('; ')}`);
  return a;
}

export class AdapterRegistry {
  #items = new Map();
  register(adapter) {
    assertAdapter(adapter);
    this.#items.set(adapter.id, adapter);
    return this;
  }
  get(id) {
    const a = this.#items.get(id);
    if (!a) throw new Error(`adaptador no registrado: ${id}`);
    return a;
  }
  forPlatform(platform, capability) {
    return [...this.#items.values()].filter((a) => a.platforms.includes(platform) && (!capability || a.capabilities[capability]));
  }
  list() {
    return [...this.#items.values()].map((a) => a.id);
  }
}
