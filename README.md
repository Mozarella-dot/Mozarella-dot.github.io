# mozarella-dot.github.io

Sitio personal estático. Reúne bots, automatizaciones y herramientas, con la
forma de verificarlos.

- Sin servidor, sin base de datos, sin cookies y sin analítica.
- HTML generado en el build con Astro y Tailwind.
- Publicado en GitHub Pages desde un repositorio público.

## Local

Requisitos: Node 22.23 o superior y un navegador Chromium para las auditorías.

```bash
npm ci
npm run dev        # http://localhost:4321
npm run build      # genera dist/
npm run preview    # sirve dist/ en http://localhost:4321
```

## Verificación

```bash
npm run check            # tipos y diagnóstico de Astro
npm run build            # build de producción
npm run check:identity   # correos, nombres y rutas fuera de política
npm run test:identity    # pruebas del gate, con casos limpios y sucios
npm run a11y             # axe-core contra el preview (necesita `npm run preview`)
```

La auditoría de accesibilidad usa `CHROME_PATH` si está definido y, si no,
`/opt/helium/helium`. En CI no corre: requiere un navegador.

## Estructura

```
src/
  pages/          Rutas: inicio, proyectos, sobre, 404
  layouts/        Base con head, navegación y pie
  components/     Header, footer y ficha de proyecto
  content/        Fichas en Markdown (colección `proyectos`)
  styles/         Tokens de diseño y estilos base
scripts/
  check-identity.sh   Gate de anonimato
  a11y.mjs            Auditoría axe-core
.github/workflows/
  ci.yml          Tipos, build e identidad en cada push y PR
  pages.yml       Build y deploy a Pages desde main
  security.yml    gitleaks, actionlint y zizmor
```

## Publicar una ficha de proyecto

1. Copiar `src/content/proyectos/_plantilla.md` a `mi-proyecto.md`.
2. Completar los campos y cambiar `status` a `publicado`.
3. Pasar el gate: `npm run check:identity`.
4. Verificar que el proyecto se pueda ejecutar desde un clon limpio.

Los archivos que empiezan con `_` no se publican.

## Reglas de publicación

- Identidad de commits: `<id>+Mozarella-dot@users.noreply.github.com`, nombre
  `Mozarella-dot`. Nada de correos personales.
- Nada de rutas absolutas del equipo (`/home/<usuario>/`, `/Users/<usuario>/`)
  en archivos versionados: el gate las trata como fuga.
- Sin datos de terceros: identificadores de servidor, credenciales, capturas
  con información de otras personas.
- Sin secretos: `gitleaks` corre sobre el historial completo en cada push.
- Acciones fijadas por SHA de commit, permisos mínimos por job.

## Licencia

Sin licencia por ahora: todos los derechos reservados. El código de los
proyectos enlazados tiene su propia licencia.
