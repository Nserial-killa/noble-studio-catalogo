---
name: optimize-media
description: Prepara videos e imágenes nuevos para el catálogo con scripts/optimizar-media.sh. De cada video genera una versión web (H.264, máx. 1280 px, sin audio salvo que esté en CON_AUDIO, CRF 26, faststart, sin metadatos, menos de 4 MB), una vista previa liviana y un póster .webp con el primer cuadro con contenido; de cada imagen, un póster .webp. Úsala al sumar el video o la captura de un proyecto, o al regenerar los existentes.
---

# Optimizar videos e imágenes del catálogo

Todo el proceso está en `scripts/optimizar-media.sh`, que está comentado. Esta skill explica cuándo y cómo correrlo, y qué revisar después. **Los originales nunca se modifican ni se borran.**

## Qué genera

| Entrada | Salida | Uso en `data/projects.json` |
|---|---|---|
| Video `assets/videos/<nombre>.mp4` | `assets/videos/web/<nombre>.mp4`: H.264, ancho máximo 1280 px, CRF 26, `+faststart`, sin metadatos. Sin audio, salvo que el video esté en la lista `CON_AUDIO` (en ese caso, AAC de 128 kbps) | `video` (visor y proyecto destacado) |
| | `assets/videos/previa/<nombre>.mp4`: 480 px de alto, CRF 28, sin audio | `previa` (tarjetas) |
| | `assets/videos/posters/<nombre>.webp`: primer cuadro con contenido, 1280 px de ancho | `poster` |
| Imagen (`.png`, `.jpg`, `.jpeg`, `.webp`) | `assets/videos/posters/<nombre>.webp`: hasta 1280 px de ancho, sin metadatos | `poster` |

## Pasos

### 1. Comprobar las herramientas
```bash
command -v ffmpeg && command -v magick
```
Si falta alguna, **no sigas**. Dile al usuario cómo instalarla (en Fedora: `sudo dnf install ffmpeg ImageMagick`) y espera.

### 2. Medir el original
Muestra al usuario la duración, la resolución, el peso y si el audio tiene sonido:
```bash
f=assets/videos/<nombre>.mp4
ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"                              # duración (s)
ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$f"   # resolución
du -h "$f"                                                                                     # peso
ffmpeg -hide_banner -i "$f" -vn -af volumedetect -f null - 2>&1 | grep max_volume              # -91 dB = silencio
```
Si el audio **tiene sonido** (por ejemplo, música o narración), pregúntale al usuario si lo quiere conservar. Si dice que sí, agrega `[<nombre>]=1` a la lista `CON_AUDIO` del script.

### 3. ¿Tiene la barra del navegador?
Las grabaciones de pantalla suelen incluir las pestañas y la barra de direcciones. Extrae la franja superior y mírala:
```bash
ffmpeg -v error -y -ss 5 -i "$f" -frames:v 1 -vf "crop=iw:120:0:0" /tmp/franja.png
```
Si aparece la barra, busca la primera fila que ya es del sitio (cambia el brillo medio de la fila):
```bash
for y in $(seq 50 70); do echo "$y: $(magick /tmp/franja.png -crop "$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 "$f")x1+0+$y" -resize 1x1! -format '%[fx:int(255*mean)]' info:)"; done
```
Agrega `[<nombre>]=<píxeles>` a la tabla `RECORTE_SUPERIOR` del script. El valor se mide sobre el original y debe ser **par**. En Chrome a 1280×720 son 58 px.

### 4. Ejecutar
```bash
bash scripts/optimizar-media.sh assets/videos/<nombre>.mp4     # un archivo (o varios)
bash scripts/optimizar-media.sh                                # todos los videos de assets/videos/
```
El script avisa con ⚠️ si una versión web supera los 4 MB, o si no encontró un cuadro con contenido para el póster.

### 5. Revisar
- **Peso:** si algo pasa de 4 MB, explícale al usuario cuál y por qué (duración larga, mucho movimiento, etc.), y propón subir el CRF a 28, recortar la duración o bajar a 960 px.
- **Póster:** míralo con la herramienta Read. No debe ser negro, ni una página en blanco, ni mostrar la barra del navegador.
- **Tabla:** muestra al usuario el peso antes y después:
  ```bash
  du -h assets/videos/<nombre>.mp4 assets/videos/{web,previa}/<nombre>.mp4 assets/videos/posters/<nombre>.webp
  ```

### 6. Conectar con los datos
Comprueba que en `data/projects.json` el proyecto tenga `video`, `previa` y `poster` apuntando a los archivos nuevos. Si el proyecto todavía no existe, sugiere la skill **add-project**.
