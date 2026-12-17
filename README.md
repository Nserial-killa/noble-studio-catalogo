# Catálogo de proyectos · Noble Studio

Sitio estático y privado (no indexado) para mostrar a clientes los proyectos realizados por Noble Studio.

> **Estado:** página construida con los 6 proyectos reales. Faltan el correo y el WhatsApp de contacto (`[TU CORREO]` y `[TU WHATSAPP]` en `index.html`).

## Ver en local

Hace falta un servidor porque los datos se cargan con `fetch`, y abrir `index.html` con doble clic (`file://`) no funciona.

```bash
cd catalogo-noble-studio
python3 -m http.server 8000
```

Luego abre <http://localhost:8000>. Para probar un filtro desde la URL: <http://localhost:8000/?categoria=portafolios>.

Alternativa con Node: `npx serve .`, que abre en <http://localhost:3000>.

## Agregar un proyecto

1. Guarda la grabación original en `assets/videos/<nombre>.mp4`. Esa carpeta no se publica: está en `.vercelignore`.
2. Ejecuta `bash scripts/optimizar-media.sh assets/videos/<nombre>.mp4`, o pide *"usa la skill optimize-media"*. Genera la versión web, la vista previa y el póster.
3. Agrega el bloque en `data/projects.json` siguiendo [`docs/project-schema.md`](docs/project-schema.md), o pide: *"usa la skill add-project"*.
4. Revisa todo con *"usa la skill review-catalog"*.

Si el sector del proyecto no tenía proyectos, su tarjeta y su grupo aparecen automáticamente.

## Desplegar en Vercel

Importa la carpeta o el repositorio en Vercel. No hay comando de build: es un sitio estático. `vercel.json` agrega la cabecera `X-Robots-Tag: noindex, nofollow` a todas las respuestas.

## Privacidad

Hay tres capas para que no aparezca en buscadores: la etiqueta meta `robots`, `robots.txt` y la cabecera `X-Robots-Tag`. **No es una protección con contraseña**: cualquiera con el enlace puede verlo.

## Archivos JSON sin comentarios

JSON no admite comentarios. Por eso:
- `.vercelignore` (este sí admite comentarios) excluye del sitio las grabaciones originales y los archivos de trabajo.
- `vercel.json`: `cleanUrls` quita el `.html` de las URLs. Los `headers` aplican a todas las rutas: `X-Robots-Tag` (no indexar), `X-Content-Type-Options: nosniff` (el navegador no adivina tipos de archivo) y `Referrer-Policy: no-referrer` (no se informa a otros sitios desde dónde se llegó).
- `.claude/settings.json`: permite a Claude Code, sin preguntar, levantar el servidor local, validar JSON y convertir imágenes (`cwebp`, `magick`).
- `data/*.json`: ver [`docs/project-schema.md`](docs/project-schema.md).
