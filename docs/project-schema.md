# Esquema de datos

El catálogo se alimenta de dos archivos JSON en `data/`. JSON **no admite comentarios**, así que la documentación vive aquí.

## `data/categories.json`

Arreglo de categorías (sectores). **El orden del arreglo es el orden de las tarjetas de sector** en la portada y de los grupos en la sección de proyectos.

| Campo         | Tipo   | Obligatorio | Descripción |
|---------------|--------|-------------|-------------|
| `id`          | número | sí | Identificador único (1, 2, 3…). |
| `slug`        | texto  | sí | Identificador para la URL (`?categoria=slug`) y para los proyectos: minúsculas, sin tildes, palabras separadas por `-`. Ej.: `"aplicaciones-web"`. |
| `nombre`      | texto  | sí | Nombre visible en la tarjeta de sector y en el encabezado del grupo. Ej.: `"Gastronomía"`. |
| `descripcion` | texto  | sí | Frase corta que aparece en la tarjeta de sector y a la derecha del encabezado del grupo. |

Slugs actuales: `gastronomia`, `ecommerce`, `aplicaciones-web`, `portafolios`.

> Una categoría sin proyectos **no se muestra**: ni su tarjeta de sector ni su grupo.

## `data/projects.json`

Arreglo de proyectos. Dentro de cada grupo se muestran en el orden del arreglo (conviene poner primero los más recientes o los más fuertes).

| Campo         | Tipo                                   | Obligatorio | Descripción |
|---------------|----------------------------------------|-------------|-------------|
| `id`          | texto                                  | sí | Único, en kebab-case (`pollo-frito-geme`). Identifica al proyecto (los archivos de video y póster usan el nombre del archivo original, no el `id`). |
| `nombre`      | texto                                  | sí | Nombre visible del proyecto. |
| `categoria`   | texto                                  | sí | Un `slug` existente en `categories.json`. |
| `descripcion` | texto                                  | sí | Una o dos frases (idealmente menos de 160 caracteres). |
| `url`         | texto (URL) o `null`                   | sí | Dirección del sitio, con `https://`. `null` solo si `tipo` es `"privado"`. |
| `video`       | texto (ruta)                           | sí | Versión web del video (máx. 1280 px; sin audio salvo los de la lista `CON_AUDIO` del script, como Cotiza), que se abre en el visor: `assets/videos/web/<nombre>.mp4`. También es el video grande del destacado. |
| `previa`      | texto (ruta)                           | sí | Vista previa liviana y sin audio de la tarjeta: `assets/videos/previa/<nombre>.mp4`. |
| `poster`      | texto (ruta)                           | sí | Imagen que se ve antes de que empiece el video: `assets/videos/posters/<nombre>.webp` (1280 px de ancho). |
| `tipo`        | `"cliente"` \| `"concepto"` \| `"privado"` | sí | `cliente` = proyecto real para un cliente; `concepto` = práctica o propuesta propia; `privado` = sistema sin acceso público (etiqueta "Acceso privado"). |
| `destacado`   | booleano                               | sí | `true` en **un solo** proyecto: el que aparece en "Proyecto destacado" en la vista "Todos". |
| `alcance`     | texto                                  | sí | Qué se hizo, en pocas palabras (columna "Alcance" de la ficha del destacado). |
| `anio`        | número                                 | sí | Año de realización, 4 dígitos (`2025`, no `"2025"`). Se escribe `anio` y no `año` para evitar la ñ en el nombre del campo. |
| `tecnologias` | arreglo de textos                      | sí | Ej.: `["HTML", "Tailwind", "JavaScript"]`. Puede estar vacío: `[]`. |

### Comportamiento según `tipo`

| `tipo`     | Etiqueta en la tarjeta | Enlace                                      |
|------------|------------------------|---------------------------------------------|
| `cliente`  | Cliente                | "Ver proyecto" → `url`, en pestaña nueva    |
| `concepto` | Concepto               | "Ver proyecto" → `url`, en pestaña nueva    |
| `privado`  | Acceso privado         | "Ver video" → abre el `video` en el visor   |

En todos los tipos, al pulsar la vista previa de la tarjeta se abre el `video` completo en el visor.

### Valores pendientes (`null`)

Mientras falte un dato confirmado por el dueño, el campo va en `null`. **Nunca se inventa un valor para rellenarlo.** Un proyecto con `tipo`, `alcance`, `anio` o `tecnologias` en `null`, o con `url` en `null` sin ser `privado`, **no está listo para publicarse**, y la skill `review-catalog` lo marca.

### Cómo se generan los videos y el póster

Se parte de la grabación original, `assets/videos/<nombre>.mp4`, que no se publica (ver `.vercelignore`). Se procesa con la skill `optimize-media`, o directamente con:

```bash
bash scripts/optimizar-media.sh assets/videos/<nombre>.mp4
```

El script genera tres archivos:
- `web/<nombre>.mp4`: H.264, máximo 1280 px, CRF 26, sin metadatos, menos de 4 MB. Va sin audio, salvo que el video esté en la lista `CON_AUDIO` del script; en ese caso el audio queda en AAC.
- `previa/<nombre>.mp4`: 480p.
- `posters/<nombre>.webp`: el primer cuadro con contenido.

Si la grabación muestra la barra del navegador, primero se agrega cuánto recortar en la tabla `RECORTE_SUPERIOR` del script.

### Ejemplo de bloque completo

```json
{
  "id": "cafe-aroma",
  "nombre": "Café Aroma",
  "categoria": "gastronomia",
  "descripcion": "Sitio de una sola página con carta, horarios y ubicación.",
  "url": "https://cafe-aroma.example",
  "video": "assets/videos/web/cafearoma.mp4",
  "previa": "assets/videos/previa/cafearoma.mp4",
  "poster": "assets/videos/posters/cafearoma.webp",
  "tipo": "cliente",
  "destacado": false,
  "alcance": "Diseño y desarrollo",
  "anio": 2025,
  "tecnologias": ["HTML", "Tailwind"]
}
```

### Reglas de validación

1. El archivo completo es JSON válido: sin comas finales ni comentarios.
2. Cada `id` es único.
3. `categoria` existe en `categories.json`.
4. `tipo` es exactamente `cliente`, `concepto` o `privado`, en minúsculas.
5. `url` empieza con `https://`, o es `null` cuando `tipo` es `privado`.
6. Los archivos de `video`, `previa` y `poster` existen en el disco.
7. `anio` es un número, no un texto.
8. Hay exactamente un proyecto con `destacado: true`, y no es `privado`, porque su botón dice "Visitar sitio".
9. Ningún campo queda en `null` al publicar, salvo `url` en los proyectos privados.
