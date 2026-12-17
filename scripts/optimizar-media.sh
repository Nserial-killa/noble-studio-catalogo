#!/usr/bin/env bash
# =========================================================================
# optimizar-media.sh — Prepara videos e imágenes para el catálogo.
#
# VIDEOS (.mp4, .mov, .webm, .mkv). Por cada original <nombre>.<ext> genera:
#   assets/videos/web/<nombre>.mp4      Versión web: H.264, máximo 1280 px de ancho,
#                                       sin audio (salvo los de la lista CON_AUDIO), CRF 26,
#                                       +faststart, sin metadatos.
#                                       Se usa en el visor y en el proyecto destacado.
#   assets/videos/previa/<nombre>.mp4   Vista previa liviana para las tarjetas (480 px de alto).
#   assets/videos/posters/<nombre>.webp Póster: el PRIMER cuadro con contenido
#                                       (ni negro ni de un solo color), 1280 px de ancho.
#
# IMÁGENES (.png, .jpg, .jpeg, .webp). Genera:
#   assets/videos/posters/<nombre>.webp Hasta 1280 px de ancho (no se agranda), sin metadatos.
#   Sirve como póster de un proyecto a partir de una captura de pantalla.
#
# Los archivos originales NUNCA se modifican.
#
# Uso (desde la raíz del proyecto):
#   bash scripts/optimizar-media.sh                     -> todos los videos de assets/videos/
#   bash scripts/optimizar-media.sh ruta/a/archivo ...  -> solo esos archivos
#
# Requiere: ffmpeg (con libx264 y libwebp) e ImageMagick (comando magick).
# =========================================================================

# -e: detenerse ante el primer error.
# -u: error si se usa una variable sin definir.
# -o pipefail: un error dentro de una tubería (|) también detiene el script.
set -euo pipefail


# --- Configuración --------------------------------------------------------

# Carpetas de destino.
DESTINO_WEB="assets/videos/web"
DESTINO_PREVIA="assets/videos/previa"
DESTINO_POSTERS="assets/videos/posters"

# Peso máximo aceptado para la versión web: 4 MB (en bytes).
PESO_MAXIMO=$((4 * 1024 * 1024))

# Píxeles a recortar ARRIBA de cada video, medidos SOBRE EL ORIGINAL.
# Sirve para quitar la barra del navegador (pestañas y dirección) de las
# grabaciones de pantalla. En las grabaciones de Chrome a 1280×720 la barra
# ocupa las filas 0 a 57, así que se recortan 58 px. Debe ser un número par
# (el formato de color yuv420p trabaja de a 2 píxeles).
# Un video que no aparece en esta tabla no se recorta.
declare -A RECORTE_SUPERIOR=(
  [jimmyportafolio]=58
  [laschemasdelmapa]=58
  [melissaportafolio]=58
  [pollofritogeme]=58
  [santiagoportafolio]=58
)

# Videos cuya versión web CONSERVA el audio (por ejemplo, porque tienen música
# o narración). El audio se convierte a AAC de 128 kbps, que reproducen todos
# los navegadores (el opus dentro de .mp4 no funciona en todos los Safari).
# La vista previa de las tarjetas siempre va sin audio: se reproduce sola y silenciada.
# Un video que no aparece aquí queda sin audio.
declare -A CON_AUDIO=(
  [cotiza]=1
)

# Para buscar el póster revisamos un cuadro cada medio segundo, hasta 15 s.
PASO_POSTER=0.5
LIMITE_POSTER=15

# Un cuadro "tiene contenido" si la desviación estándar de su brillo
# (de 0 a 1) supera este valor. Un cuadro negro o de un solo color da casi 0;
# una página con texto e imágenes da más de 0.1.
UMBRAL_CONTENIDO=0.04

# Opciones que eliminan los metadatos (fecha, programa usado, etc.):
#   -map_metadata -1   no copia los metadatos del original.
#   -map_chapters -1   no copia capítulos.
#   -fflags +bitexact / -flags:v +bitexact  evitan que ffmpeg escriba su
#                      propio nombre y versión en el archivo.
#   -metadata:s:v:0 encoder=   borra la etiqueta "encoder" (Lavc libx264) del video.
#   -bsf:v filter_units=remove_types=6   quita las unidades SEI (tipo 6) del H.264,
#                      donde x264 escribe su versión y toda su configuración.
#                      Los reproductores no las necesitan.
SIN_METADATOS=(-map_metadata -1 -map_chapters -1 -fflags +bitexact -flags:v +bitexact
               -metadata:s:v:0 encoder= -bsf:v filter_units=remove_types=6)


# --- Funciones ------------------------------------------------------------

# Escribe el peso de un archivo en bytes (stat -c %s es la versión de Linux).
# Parámetro: $1 = ruta del archivo.
peso_en_bytes() {
  stat -c %s "$1"
}

# Convierte bytes a un texto legible, por ejemplo "1.4 MB".
# Parámetro: $1 = cantidad de bytes.
legible() {
  awk -v b="$1" 'BEGIN { if (b >= 1048576) printf "%.1f MB", b/1048576; else printf "%.0f KB", b/1024 }'
}

# Arma el filtro de recorte + escalado de ffmpeg para un video.
# Parámetros: $1 = nombre del video (sin extensión), $2 = escalado deseado.
# Ejemplo de salida: "crop=iw:ih-58:0:58,scale='min(1280,iw)':-2"
filtro_video() {
  local nombre="$1" escala="$2"
  # ${RECORTE_SUPERIOR[$nombre]:-0}: el valor de la tabla, o 0 si no está.
  local recorte="${RECORTE_SUPERIOR[$nombre]:-0}"
  if [ "$recorte" -gt 0 ]; then
    # crop=ancho:alto:x:y -> mismo ancho, alto menos el recorte, empezando en la fila "recorte".
    echo "crop=iw:ih-${recorte}:0:${recorte},${escala}"
  else
    echo "$escala"
  fi
}

# Procesa un video: versión web, vista previa y póster.
# Parámetro: $1 = ruta del video original.
procesar_video() {
  local origen="$1"
  # basename quita la carpeta; ${...%.*} quita la extensión.
  local archivo; archivo="$(basename "$origen")"
  local nombre="${archivo%.*}"
  echo "→ Video: $archivo"

  # --- 1. Versión web --------------------------------------------------
  # scale='min(1280,iw)':-2  ancho máximo 1280 (no agranda); -2 = alto proporcional y par.
  # Audio: -an lo quita; si el video está en CON_AUDIO, se convierte a AAC.
  # Se guarda en un arreglo para pasarlo a ffmpeg como opciones separadas.
  # -crf 26                  calidad constante (más alto = más liviano).
  # -preset slow             comprime mejor a cambio de tardar más.
  # -pix_fmt yuv420p         formato de color que reproducen todos los navegadores.
  # -movflags +faststart     índice al inicio: el video empieza a verse antes de bajar entero.
  local audio=(-an)
  if [ -n "${CON_AUDIO[$nombre]:-}" ]; then
    audio=(-c:a aac -b:a 128k)
  fi

  ffmpeg -y -loglevel error -i "$origen" \
    -vf "$(filtro_video "$nombre" "scale='min(1280,iw)':-2")" \
    "${audio[@]}" -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p \
    -movflags +faststart "${SIN_METADATOS[@]}" \
    "$DESTINO_WEB/$nombre.mp4"

  # Comprobamos el límite de 4 MB y avisamos si no se cumple.
  local peso; peso="$(peso_en_bytes "$DESTINO_WEB/$nombre.mp4")"
  if [ "$peso" -gt "$PESO_MAXIMO" ]; then
    echo "  ⚠️  $nombre.mp4 pesa $(legible "$peso"): supera los 4 MB." \
         "Prueba con -crf 28, recortando la duración o bajando a 960 px de ancho."
  fi

  # --- 2. Vista previa para las tarjetas --------------------------------
  # Igual que la web pero a 480 px de alto, 30 cuadros por segundo y CRF 28.
  ffmpeg -y -loglevel error -i "$origen" \
    -vf "$(filtro_video "$nombre" "scale=-2:480,fps=30")" \
    -an -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p \
    -movflags +faststart "${SIN_METADATOS[@]}" \
    "$DESTINO_PREVIA/$nombre.mp4"

  # --- 3. Póster: primer cuadro con contenido ---------------------------
  # Archivo temporal para probar cada cuadro (mktemp crea un nombre único).
  local temporal; temporal="$(mktemp --suffix=.png)"
  local segundo=0 elegido=""

  # Recorremos el video de medio en medio segundo.
  # awk compara números con decimales, cosa que bash no sabe hacer.
  while awk -v s="$segundo" -v l="$LIMITE_POSTER" 'BEGIN { exit !(s <= l) }'; do
    # Extraemos UN cuadro (-frames:v 1) en ese segundo, ya recortado y a 1280 px.
    ffmpeg -y -loglevel error -ss "$segundo" -i "$origen" -frames:v 1 \
      -vf "$(filtro_video "$nombre" "scale=1280:-2")" "$temporal"

    # Desviación estándar del brillo del cuadro (0 = un solo color).
    local variacion
    variacion="$(magick "$temporal" -colorspace Gray -format '%[fx:standard_deviation]' info:)"

    # ¿Supera el umbral? Entonces es el primer cuadro con contenido.
    if awk -v v="$variacion" -v u="$UMBRAL_CONTENIDO" 'BEGIN { exit !(v > u) }'; then
      elegido="$segundo"
      break
    fi
    # Si no, avanzamos medio segundo.
    segundo="$(awk -v s="$segundo" -v p="$PASO_POSTER" 'BEGIN { print s + p }')"
  done

  # Si ningún cuadro pasó el umbral, usamos el último revisado y avisamos.
  if [ -z "$elegido" ]; then
    echo "  ⚠️  No se encontró un cuadro con contenido en los primeros ${LIMITE_POSTER} s; se usa el último revisado."
    elegido="$LIMITE_POSTER"
  fi

  # Convertimos el cuadro elegido a .webp (calidad 80, sin metadatos con -strip).
  magick "$temporal" -strip -quality 80 "$DESTINO_POSTERS/$nombre.webp"
  rm -f "$temporal"
  echo "  póster: segundo $elegido"
}

# Procesa una imagen: la convierte en póster .webp de hasta 1280 px.
# Parámetro: $1 = ruta de la imagen original.
procesar_imagen() {
  local origen="$1"
  local archivo; archivo="$(basename "$origen")"
  local nombre="${archivo%.*}"
  echo "→ Imagen: $archivo"
  # "1280x>" reduce a 1280 px de ancho solo si es más ancha (nunca agranda).
  # -strip elimina metadatos (EXIF, ubicación GPS, etc.).
  magick "$origen" -resize '1280x>' -strip -quality 80 "$DESTINO_POSTERS/$nombre.webp"
}


# --- Programa principal ---------------------------------------------------

# Comprobamos que estén las herramientas; si falta alguna, explicamos cómo instalarla.
for herramienta in ffmpeg magick; do
  if ! command -v "$herramienta" > /dev/null; then
    echo "Falta $herramienta. En Fedora: sudo dnf install ffmpeg ImageMagick" >&2
    exit 1
  fi
done

# Creamos las carpetas de destino (-p: no falla si ya existen).
mkdir -p "$DESTINO_WEB" "$DESTINO_PREVIA" "$DESTINO_POSTERS"

# Archivos a procesar: los que se pasaron como argumentos o, si no hay,
# todos los videos que están DIRECTAMENTE en assets/videos/ (los originales).
if [ "$#" -gt 0 ]; then
  archivos=("$@")
else
  archivos=(assets/videos/*.mp4)
fi

# Decidimos qué hacer con cada archivo según su extensión.
for archivo in "${archivos[@]}"; do
  # ${archivo##*.} = extensión; ,, la pasa a minúsculas.
  extension="${archivo##*.}"
  case "${extension,,}" in
    mp4|mov|webm|mkv) procesar_video "$archivo" ;;
    png|jpg|jpeg|webp) procesar_imagen "$archivo" ;;
    *) echo "→ Se omite $archivo: extensión .$extension no reconocida." ;;
  esac
done

echo "Listo."
