---
name: add-project
description: Agrega un proyecto nuevo al catálogo. Pide los datos, los valida contra docs/project-schema.md, inserta el bloque en data/projects.json y recuerda preparar el póster. Úsala cuando el usuario quiera sumar, cargar o publicar un proyecto en el catálogo.
---

# Agregar un proyecto al catálogo

## 1. Pedir los datos
Lee primero `docs/project-schema.md` y `data/categories.json`. Luego pide al usuario lo que falte, en una sola pregunta agrupada:

- **nombre** del proyecto
- **categoria**: ofrece los slugs de `categories.json`
- **descripcion** corta (1–2 frases, idealmente menos de 160 caracteres)
- **url** del sitio (con `https://`), o ninguna si es un sistema privado
- **tipo**: `cliente` (real), `concepto` (práctica o propuesta) o `privado` (sin acceso público)
- **alcance**: qué se hizo, en pocas palabras
- **anio** (año de realización)
- **tecnologias** usadas
- la grabación original del **video** (`assets/videos/<archivo>.mp4`)
- si debe ser el **destacado** (solo puede haber uno)
- ruta de la **captura** original para el póster, si ya la tiene

No inventes datos. Si el usuario todavía no tiene un dato, déjalo en `null` (está pendiente) y avísale que el proyecto no está listo para publicarse.

## 2. Generar el id
`id` en kebab-case a partir del nombre: minúsculas, sin tildes, espacios cambiados por `-` (ej.: "Café Aroma" → `cafe-aroma`). Verifica que no exista ya en `projects.json`.

## 3. Validar
Aplica las reglas de `docs/project-schema.md`:
- `categoria` existe en `categories.json`
- `tipo` es `cliente`, `concepto` o `privado`
- `anio` es un número de 4 dígitos
- `url` empieza con `https://`, o es `null` si `tipo` es `privado`
- `tecnologias` es un arreglo
- `video` = `assets/videos/web/<nombre>.mp4`, `previa` = `assets/videos/previa/<nombre>.mp4` y `poster` = `assets/videos/posters/<nombre>.webp`, donde `<nombre>` es el nombre del archivo original, y los tres archivos existen
- si es `destacado: true`, quita el `true` del destacado anterior (pregunta antes)

Si algo no cumple, explica qué y pide la corrección.

## 4. Insertar
Agrega el bloque en `data/projects.json`, al inicio del arreglo salvo que el usuario indique otra posición, con el mismo formato e indentación (2 espacios) y el mismo orden de campos que el esquema. Después comprueba que el JSON sigue siendo válido:

```bash
python3 -m json.tool data/projects.json > /dev/null && echo "JSON válido"
```

## 5. Generar videos y póster
Si los archivos de los tres campos todavía no existen, usa la skill **optimize-media** con la grabación original (o con una captura, si solo hay imagen).

## 6. Cerrar
Muestra el bloque agregado y sugiere ejecutar **review-catalog**.
