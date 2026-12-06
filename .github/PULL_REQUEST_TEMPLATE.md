## Qué cambia y por qué

<!-- Una o dos frases. Enlazá el issue si existe. -->

## Lista de control

- [ ] `node scripts/verify-all.mjs` en verde (o indico qué se omitió y por qué).
- [ ] Sin datos reales: ningún cliente, credencial, token ni dato personal. Los perfiles de `tenants/examples/` son ficticios.
- [ ] Licencias: solo MIT, Apache-2.0, BSD o ISC; lo de terceros va sin modificar, con commit fijado y hash (`scripts/vendor.mjs`).
- [ ] Cifras y datos de plataformas con fuente oficial y fecha, o marcados como hipótesis.
- [ ] Nada se publica, envía ni gasta sin aprobación humana; `guard-publish` no se debilita.
- [ ] Pruebas nuevas para el código nuevo; casos de disparo y de honestidad si hay una skill nueva.
- [ ] Documentación actualizada (README, `docs/`, ADR en `docs/DECISIONS.md` si la decisión es de diseño).

## Qué no se verificó

<!-- Sé explícito: lo no probado se dice. -->
