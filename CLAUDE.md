# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Catálogo de proyectos — Noble Studio

## Qué es
Sitio web estático que Noble Studio envía a clientes potenciales para mostrarles sus proyectos. **No forma parte del sitio principal**, no tiene enlace desde su menú y no debe aparecer en buscadores.

### Fase actual
- Página construida con el diseño aprobado ("estilo B") y los 6 proyectos reales.
- Pendiente: el correo y el WhatsApp de contacto (marcadores `[TU CORREO]` y `[TU WHATSAPP]` en `index.html`).
- Si falta un dato de un proyecto, va en `null`: **no inventar valores**, preguntarle al dueño (ver `docs/project-schema.md`).

## Stack
- HTML + JavaScript vanilla (módulos ES) + Tailwind por CDN (versión fija 3.4.17).
- Fuentes de Google Fonts: IBM Plex Sans e IBM Plex Mono.
- Sin backend, sin base de datos, sin npm ni paso de build.
- Despliegue en Vercel (`vercel.json`, con `cleanUrls`).

## Estructura
```
index.html               Página única
css/styles.css           Estilos que Tailwind no cubre (foco, estados, video)
js/main.js               Entrada: carga los JSON y coordina todo
js/filters.js            Filtros por sector y ?categoria= en la URL
js/render.js             Construye sectores, destacado, grupos, tarjetas y mensajes
js/video.js              Vistas previas (mouse en escritorio, scroll en móvil) y visor <dialog>
data/categories.json     Sectores (el orden = orden de tarjetas y grupos)
data/projects.json       Proyectos
assets/brand/            Logo oficial (logo-noblestudio.png, original) y sus derivados:
                         logo-ns.webp (encabezado), favicon.png, apple-touch-icon.png
assets/videos/*.mp4      Grabaciones originales (no se publican: .vercelignore)
assets/videos/web/       Versión web (<nombre>.mp4: ≤1280 px, <4 MB, audio solo si está en CON_AUDIO) → campo "video"
assets/videos/previa/    Vista previa de las tarjetas (<nombre>.mp4, 480p) → campo "previa"
assets/videos/posters/   Pósters (<nombre>.webp, primer cuadro con contenido) → campo "poster"
scripts/optimizar-media.sh  Genera web, previa y póster desde los originales (ffmpeg + magick)
docs/project-schema.md   Esquema de los JSON y reglas de validación
.claude/skills/          add-project, optimize-media, review-catalog
```

## Diseño aprobado ("estilo B"): respetarlo con exactitud

### Tipografía
- **IBM Plex Sans** (400, 500, 600, 700) para todo.
- **IBM Plex Mono** para números y datos pequeños (líneas de etiqueta, tecnologías, ficha del destacado).

### Colores
| Uso | Color |
|---|---|
| Tinta: fondos oscuros y texto principal | `#14171C` |
| Superficie oscura (tarjetas sobre fondo oscuro) / su borde | `#1E2229` / `#2E333B` |
| Dorado: acento, botones, tarjeta activa (fondo) | `#B8913A` |
| Dorado para texto sobre blanco o gris cálido | `#8C6A1F` |
| Gris cálido (fondo de proyectos) / bordes claros | `#F5F4F1` / `#E3E1DC` |
| Texto secundario / texto tenue (sobre claro) | `#3A3F47` / `#5B616B` |
| Texto tenue sobre oscuro | `#A9AEB6` y `#C9CDD3` |

Contraste (WCAG AA pide 4.5:1 en texto normal):
- `#B8913A` sobre blanco da **2.9:1**, así que no puede ser color de texto en fondos claros. Ahí se usa `#8C6A1F` (5.0:1 sobre blanco, **4.55:1 sobre `#F5F4F1`**, justo en el límite). `#B8913A` sí puede ser texto sobre tinta (6.1:1) o sobre `#1E2229` (5.4:1), y en fondos claros solo sirve como subrayado o detalle.
- Sobre el dorado `#B8913A` (tarjeta activa, bloque de contacto) todo el texto va en tinta `#14171C` (6.1:1). Los grises `#3A3F47` (3.6:1) y `#A9AEB6` (1.3:1) **no pasan** sobre dorado.
- Los grises tenues pasan sin problema en sus fondos: `#5B616B` sobre `#F5F4F1` da 5.7:1 y `#A9AEB6` sobre `#1E2229`, 7.2:1.

### Forma
Bordes casi rectos: 4px en botones y 6–8px en tarjetas. **Nada de degradados, emojis ni sombras exageradas.**

### Estructura de la página (de arriba a abajo)
1. **Encabezado oscuro** (`#14171C`): logo oficial (monograma NS, `assets/brand/logo-ns.webp`) en un cuadro con borde dorado, el nombre "Noble Studio" y un botón dorado "Solicitar propuesta" que baja al contacto.
2. **Portada oscura**, continuación del encabezado:
   - línea pequeña en mono dorado: "Catálogo de proyectos · Edición 2026";
   - título "Trabajo hecho a la medida de cada negocio." (≈76px en escritorio, 38px en móvil, peso 600, interletrado `-0.03em`);
   - párrafo: "Elegí un sector para ver los proyectos que más se parecen a lo que necesitás.";
3. **Barra de filtros por sector**, hija directa de `<body>` para que `position: sticky` la deje fija arriba al bajar:
   - Fondo tinta, continuación de la portada, con una línea fina `#2E333B` abajo.
   - Botones compactos con **solo el nombre**: "Todos" más uno por categoría con proyectos. Sin contadores ni descripciones.
   - Inactivo: borde `#2E333B`, texto `#C9CDD3`, fondo transparente; con el mouse encima, borde dorado. Activo: fondo `#B8913A`, texto `#14171C`.
   - Son `<button>` con `aria-pressed`.
   - En móvil la fila no se parte: se desliza de lado.
   - (Decisión del dueño, 17-12-2026: reemplazó las tarjetas de sector con contadores y eliminó la franja "Enlace de esta vista").
4. **Proyecto destacado** (solo en la vista "Todos"): video grande a la izquierda. A la derecha, la etiqueta en mono dorado "Proyecto destacado · Cliente", el nombre, la descripción, una ficha de 3 columnas (Sector, Alcance, Año) entre líneas finas y un botón oscuro "Visitar sitio".
5. **Proyectos agrupados por sector** sobre `#F5F4F1`:
   - Encabezado de cada grupo: borde superior de 2px en tinta, nombre del sector (32px, 600) y descripción del sector a la derecha. Sin contador.
   - Con un filtro activo solo se ve ese grupo. Un sector sin proyectos no se muestra.
   - Tarjetas blancas (borde `#E3E1DC`, radio 8px): video de vista previa en 16:10, etiqueta de tipo (Cliente / Concepto / Acceso privado), título (21px, 600), descripción y un pie con las tecnologías en mono a la izquierda y el enlace "Ver proyecto", subrayado en dorado, a la derecha.
   - Cuadrícula: `grid-template-columns: repeat(auto-fill, minmax(340px, 1fr))` en escritorio (3 columnas) y 1 columna en móvil.
6. **"Cómo trabajamos"**: 3 pasos con el número en un círculo tinta con texto dorado.
   1. Diagnóstico: "Conversamos sobre tu negocio y definimos alcance, plazos y costo."
   2. Diseño y desarrollo: "Te mostramos avances para revisar y ajustar antes de publicar."
   3. Entrega y soporte: "Publicamos el sitio, te enseñamos a usarlo y seguimos disponibles."
7. **Contacto** (`id` de destino de los botones de propuesta): fondo tinta con un bloque dorado grande que dice "¿Tenés un proyecto en mente?" y "Contanos qué necesitás y te preparamos una propuesta a la medida.", con un botón oscuro "Escribir por WhatsApp" y un botón con borde "Enviar un correo". Debajo, en pequeño: "Noble Studio · San José, Costa Rica", el correo y el WhatsApp. Hasta tener los datos reales se dejan los marcadores `[TU CORREO]` y `[TU WHATSAPP]`.

### Móvil (390px)
- Encabezado compacto con un botón "Contacto" en lugar de "Solicitar propuesta".
- La barra de filtros es una sola fila que se desliza de lado. Al cargar con `?categoria=`, la fila se desplaza para mostrar el botón activo (`marcarFiltroActivo`).
- Todo lo demás en una columna.
- Botones de acción a todo el ancho y de al menos 50px de alto.

### Textos
La interfaz usa **voseo** ("Elegí", "Contanos", "Tenés"). Mantenerlo en cualquier texto nuevo.

## Comportamiento
- `main.js` carga `categories.json` y `projects.json` en paralelo. Si falla, muestra un mensaje de error.
- Solo se muestran los sectores (tarjeta y grupo) que tienen al menos un proyecto, en el orden de `categories.json`.
- `?categoria=` solo se acepta si es un slug visible; cualquier otro valor cae en "Todos", y elegir "Todos" quita el parámetro. Cada clic hace `history.pushState` y `popstate` vuelve a leer la URL, así que atrás y adelante funcionan.
- El enlace del tipo `privado` dice "Ver video" y abre el video del proyecto, porque esos proyectos no tienen `url`. Los demás dicen "Ver proyecto" y abren la `url` en una pestaña nueva con `rel="noopener noreferrer"`.
- **Videos** (`js/video.js`):
  - Las tarjetas usan `previa` y el destacado usa `video`. Todos van `muted`, `playsinline`, `loop`, `preload="none"` y con `poster`.
  - **Escritorio**, detectado con `matchMedia('(hover: hover) and (pointer: fine)')`: la vista previa se reproduce con `mouseenter` o `focusin` sobre toda la tarjeta, y se pausa con `mouseleave` o `focusout`.
  - **Móvil:** un `IntersectionObserver` reproduce solo el video **más visible** (al menos 60 % en pantalla). Nunca hay dos a la vez: `reproducir()` pausa el anterior.
  - **`prefers-reduced-motion: reduce`:** nada se reproduce solo, y se muestra `.medio__play`, un play centrado.
  - El modo se decide al dibujar cada tarjeta. Si cambia el dispositivo (por ejemplo, se conecta un mouse), aplica al siguiente cambio de sector.
  - `main.js` llama a `reiniciarVistasPrevias()` antes de volver a dibujar.
  - **Visor:** al pulsar un video se abre el `<dialog id="visor-video">` con la versión web y controles, y se pausa la vista previa activa. Se cierra con "Cerrar", con Escape o con un clic en el fondo. Tab y Shift+Tab dan la vuelta dentro (`atraparFoco`). Al cerrar se quita el `src` y el foco vuelve al botón de la tarjeta.
  - **Probar el modo escritorio en Chrome sin interfaz:** siempre informa `hover: none`. Hay que sobrescribir `matchMedia` en la prueba con `Page.addScriptToEvaluateOnNewDocument`; `Emulation.setEmulatedMedia` no sirve para `hover`.
- **Al elegir un sector** estando más abajo que el comienzo de los proyectos, `subirAlContenidoSiHaceFalta()` (en `main.js`) sube hasta dejar `#contenido` justo debajo de la barra fija. Si la persona está arriba, no se mueve nada. `#contenido` tiene `scroll-margin-top: 72px` para que "Saltar al contenido" tampoco quede tapado.
- **Compartir una vista:** no hay botón propio; se copia la URL del navegador, que ya incluye `?categoria=`.

## Convenciones
- **Idioma:** la interfaz, las variables, las funciones y los comentarios van en español. Los nombres de archivo siguen el árbol de arriba.
- **Seguridad:** los datos del JSON se insertan con `textContent` o `setAttribute`, nunca con `innerHTML`.
- **Accesibilidad:** las imágenes llevan `alt`; los filtros son `<button>` con `aria-pressed`; el foco es visible; hay un enlace "Saltar al contenido"; un `aria-live` anuncia cuántos proyectos se muestran; los videos de vista previa son decorativos o llevan `aria-label`.
- **Privacidad:** se mantienen las tres capas: `<meta name="robots" content="noindex, nofollow">`, `robots.txt` con `Disallow: /` y la cabecera `X-Robots-Tag` en `vercel.json`.
- **Videos y pósters:** los archivos generados se llaman como el original (`<nombre>`), no como el `id` del proyecto. A las grabaciones de Chrome se les recortan 58 px arriba (la barra del navegador) y quedan en 1280×662. Como son más anchas que las tarjetas 16:10, `object-fit: cover` recorta un poco los costados.
- **Datos:** respetar `docs/project-schema.md`.
- Código simple y sin dependencias nuevas.

## Correr en local
`fetch` no funciona con `file://`, así que hace falta un servidor estático:
```bash
python3 -m http.server 8000
# abrir http://localhost:8000  (filtro: http://localhost:8000/?categoria=portafolios)
```

## Validar (no hay tests ni linter)
```bash
python3 -m json.tool data/projects.json > /dev/null && echo OK   # igual para categories.json y vercel.json
```
La revisión completa (esquema, archivos, campos pendientes, privacidad y contraste) es la skill `review-catalog`. Para cargar un proyecto: `optimize-media` → `add-project` → `review-catalog`.

## Detalles que no se ven a simple vista
- **Tailwind por CDN inserta sus estilos base después de `styles.css`.** Su regla `[type='button'] { background-color: transparent }` pesa lo mismo que una clase. Por eso los componentes que son `<button>` con fondo propio llevan más especificidad: `button.sector`, `button.medio` y `.boton.boton--dorado`. Si un botón nuevo sale sin fondo, la causa es esta.
- **Márgenes del contenedor:** `.contenedor` deja 20 px de margen hasta 1023 px y 40 px desde 1024 px. A 768 px eso da 728 px útiles, lo justo para dos columnas de `minmax(340px, 1fr)`; con 40 px de margen quedaría una sola.
- **Aviso en la consola:** Tailwind por CDN siempre muestra "should not be used in production". Es esperado: el stack elegido no tiene paso de build.
- **Logo:** los derivados salen del original con ImageMagick: `-trim` quita el margen transparente, y después se redimensiona (96 px de alto para el encabezado, 64×64 sobre un cuadro tinta para el favicon, 180×180 para iPhone). Si cambia el logo, hay que regenerar los tres.
- **Colores duplicados:** los colores viven en dos lugares, `tailwind.config` (en `index.html`) y las variables de `:root` (en `styles.css`). Se cambian juntos.
- **Videos nuevos:** se usa `bash scripts/optimizar-media.sh assets/videos/<nombre>.mp4` (ver la skill `optimize-media`). Si la grabación muestra la barra del navegador, antes se agrega el recorte a la tabla `RECORTE_SUPERIOR` del script.
- **Audio:** los videos web van sin audio, salvo los de la lista `CON_AUDIO` del script. Hoy solo Cotiza, que tiene música: su versión web lleva AAC y suena en el visor. Las vistas previas y el destacado siempre van silenciados.

## Regla de comentarios (OBLIGATORIA)
El dueño del proyecto usa este código para estudiar. **Todo el código debe estar completamente comentado en español**: qué hace cada bloque, cada función (con JSDoc: parámetros y retorno) y cada regla CSS. Al modificar código, actualiza también sus comentarios. Los archivos JSON no admiten comentarios; su documentación va en `docs/`.
