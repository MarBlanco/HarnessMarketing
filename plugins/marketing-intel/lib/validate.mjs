// marketing-intel · validador mínimo de JSON Schema (subconjunto: type, enum, const, required, properties,
// additionalProperties, items, minimum, maximum, minItems, pattern, format date-time, $ref a #/$defs). Sin dependencias.
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
const isType = (v, t) => (t === 'number' ? typeof v === 'number' && Number.isFinite(v) : t === 'integer' ? Number.isInteger(v) : typeOf(v) === t);

export function validate(schema, value, root = schema, path = '$') {
  const errors = [];
  const s = schema.$ref ? resolve(root, schema.$ref) : schema;
  if (s.const !== undefined && value !== s.const) errors.push(`${path}: debe ser ${JSON.stringify(s.const)}`);
  if (s.enum && !s.enum.includes(value)) errors.push(`${path}: valor fuera de ${JSON.stringify(s.enum)}`);
  if (s.type) {
    const types = Array.isArray(s.type) ? s.type : [s.type];
    if (!types.some((t) => isType(value, t))) return [...errors, `${path}: tipo ${typeOf(value)} no permitido (${types.join('|')})`];
  }
  if (typeof value === 'number') {
    if (s.minimum !== undefined && value < s.minimum) errors.push(`${path}: menor que ${s.minimum}`);
    if (s.maximum !== undefined && value > s.maximum) errors.push(`${path}: mayor que ${s.maximum}`);
  }
  if (typeof value === 'string') {
    if (s.pattern && !new RegExp(s.pattern).test(value)) errors.push(`${path}: no cumple el patrón ${s.pattern}`);
    if (s.format === 'date-time' && Number.isNaN(Date.parse(value))) errors.push(`${path}: fecha inválida`);
    if (s.minLength && value.length < s.minLength) errors.push(`${path}: vacío o demasiado corto`);
  }
  if (Array.isArray(value)) {
    if (s.minItems && value.length < s.minItems) errors.push(`${path}: faltan elementos (mínimo ${s.minItems})`);
    if (s.items) value.forEach((v, i) => errors.push(...validate(s.items, v, root, `${path}[${i}]`)));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const k of s.required ?? []) if (!(k in value)) errors.push(`${path}.${k}: falta`);
    for (const [k, sub] of Object.entries(s.properties ?? {})) if (k in value) errors.push(...validate(sub, value[k], root, `${path}.${k}`));
    if (s.additionalProperties === false) for (const k of Object.keys(value)) if (!(k in (s.properties ?? {}))) errors.push(`${path}.${k}: propiedad no permitida`);
  }
  return errors;
}

function resolve(root, ref) {
  if (!ref.startsWith('#/')) throw new Error(`$ref no soportado: ${ref}`);
  return ref.slice(2).split('/').reduce((n, k) => n?.[k], root);
}
