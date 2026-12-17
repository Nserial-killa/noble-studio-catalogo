---
name: review-catalog
description: Revisa la salud del catálogo (JSON válido y conforme al esquema, imágenes existentes, alt, noindex en las tres capas y contraste de colores) y entrega un reporte corto con ✅/⚠️/❌. Úsala antes de desplegar o después de agregar proyectos.
---

# Revisar el catálogo

Solo lee y reporta. **No corrijas nada sin preguntar.**

## Revisiones

### 1. JSON válido
```bash
python3 -m json.tool data/categories.json > /dev/null && echo OK
python3 -m json.tool data/projects.json > /dev/null && echo OK
python3 -m json.tool vercel.json > /dev/null && echo OK
```

### 2. Esquema (ver `docs/project-schema.md`)
Para cada proyecto revisa:
- que estén todos los campos obligatorios
- que el `id` sea único
- que la `categoria` exista en `categories.json`
- que `tipo` sea `cliente`, `concepto` o `privado`
- que `anio` sea un número
- que `url` empiece con `https://` (o sea `null` solo si `tipo` es `privado`)
- que `tecnologias` sea un arreglo
- que haya exactamente un `destacado: true` y que no sea `privado`
- campos en `null` (pendientes): ⚠️ con la lista de proyecto → campo

### 3. Videos y pósters
- El archivo de cada `video` y de cada `poster` existe.
- El póster es `.webp` y mide 1280 px de ancho (`identify`).
- ❌ si algún video de `assets/videos/web/` pesa 4 MB o más (`ls -lh assets/videos/web/`).
- ⚠️ si algún original de `assets/videos/` no tiene su versión en `web/`, `previa/` y `posters/` (usar la skill **optimize-media**).

### 4. Texto alternativo
- Cada `<img>` de `index.html` y de `js/render.js` tiene `alt`.
- Los `<video>` de vista previa tienen `muted` y `playsinline`, y llevan `aria-label` o están marcados como decorativos.

### 5. Privacidad (las tres capas)
- `index.html` contiene `<meta name="robots" content="noindex, nofollow">`.
- `robots.txt` contiene `Disallow: /`.
- `vercel.json` envía `X-Robots-Tag: noindex, nofollow` en `/(.*)`.

### 6. Contraste (WCAG AA: 4.5:1 para texto normal)
Revisa los colores de texto de `css/styles.css` y de la configuración de Tailwind en `index.html`. Pares esperados (ver la tabla de colores en `CLAUDE.md`):
| Texto | Fondo | Contraste |
|---|---|---|
| `#8C6A1F` dorado texto | `#FFFFFF` / `#F5F4F1` | 5.0 / 4.55:1 ✅ |
| `#14171C` tinta | `#B8913A` dorado | 6.1:1 ✅ |
| `#B8913A` dorado | `#14171C` / `#1E2229` | 6.1 / 5.4:1 ✅ |
| `#5B616B` tenue | `#FFFFFF` / `#F5F4F1` | 6.2 / 5.7:1 ✅ |
| `#A9AEB6` tenue oscuro | `#14171C` / `#1E2229` | 8.1 / 7.2:1 ✅ |
| `#B8913A` dorado | `#FFFFFF` / `#F5F4F1` | ≈2.9:1 ❌ si se usa en texto |
| `#3A3F47` o `#A9AEB6` | `#B8913A` dorado | 3.6 / 1.3:1 ❌ |

Marca ❌ si `#B8913A` es color de **texto** sobre fondo claro, o si hay texto gris sobre dorado. Si aparece un color nuevo, calcula su contraste.

### 7. Marcadores sin completar
Avisa ⚠️ si quedan `[TU CORREO]`, `[TU WHATSAPP]` o proyectos `ejemplo-*`, para que no se desplieguen sin querer.

## Reporte
Corto, con este formato:

```
Revisión del catálogo — <fecha>
✅ JSON válido (3 archivos)
✅ Esquema: 6 proyectos correctos
⚠️ Pendientes: 2 proyectos con campos en null
✅ Videos: 6/6 por debajo de 4 MB
✅ Alt: 6/6
✅ Privacidad: 3/3 capas
✅ Contraste: sin problemas
⚠️ Quedan [TU CORREO] y [TU WHATSAPP]

Siguiente paso sugerido: …
```
