/* =========================================================================
   video.js — Todo lo relacionado con los videos:
     1. Vistas previas (los videos silenciados de las tarjetas y del destacado):
          - En ESCRITORIO (hay mouse) se reproducen al pasar el mouse por la
            tarjeta, o al llegar a ella con el teclado, y se pausan al salir.
          - En MÓVIL (pantalla táctil) se reproducen solos cuando entran en
            pantalla y se pausan al salir. Nunca hay más de uno a la vez:
            si hay varios visibles, se reproduce el que más se ve.
          - Con "reducir movimiento" activado no se reproduce nada solo:
            se ve el póster con un botón de play (ver css/styles.css).
     2. Visor: la ventana emergente (<dialog id="visor-video">) para ver el
        video completo, en grande y con controles.
   ========================================================================= */


// =========================================================================
// Preferencias del dispositivo
// =========================================================================

// "Reducir movimiento": algunas personas lo activan en su sistema operativo
// (por mareos, migrañas o para concentrarse). matchMedia permite consultar
// desde JavaScript las mismas condiciones que @media en CSS.
const consultaMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');

// ¿Es un dispositivo con mouse? "hover: hover" = puede pasar el puntero por
// encima sin hacer clic; "pointer: fine" = el puntero es preciso (mouse o
// trackpad, no un dedo). En celulares y tabletas esta consulta es falsa.
const consultaMouse = window.matchMedia('(hover: hover) and (pointer: fine)');

// En móvil, un video se considera "en pantalla" cuando se ve al menos el 60 %.
const VISIBILIDAD_MINIMA = 0.6;


// =========================================================================
// Reproducción: un solo video a la vez
// =========================================================================

// La vista previa que se está reproduciendo ahora (o null si ninguna).
let videoActivo = null;


/**
 * Reproduce una vista previa y pausa la que estuviera sonando antes.
 * Así nunca hay dos vistas previas en movimiento al mismo tiempo.
 * @param {HTMLVideoElement} video - Vista previa a reproducir.
 */
function reproducir(video) {
  // Si había otra activa, la pausamos primero.
  if (videoActivo && videoActivo !== video) {
    videoActivo.pause();
  }
  videoActivo = video;
  // play() devuelve una promesa que puede fallar (por ejemplo, si el navegador
  // bloquea la reproducción automática). El .catch evita un error en consola:
  // en ese caso simplemente se sigue viendo el póster.
  video.play().catch(() => {});
}


/**
 * Pausa una vista previa y, si era la activa, deja de considerarla activa.
 * @param {HTMLVideoElement} video - Vista previa a pausar.
 */
function pausar(video) {
  video.pause();
  if (videoActivo === video) {
    videoActivo = null;
  }
}


// =========================================================================
// Escritorio: reproducir al pasar el mouse (o al enfocar con el teclado)
// =========================================================================

/**
 * Hace que una vista previa se reproduzca mientras el mouse está sobre su
 * zona (la tarjeta completa) o mientras el foco del teclado está dentro de ella.
 * @param {HTMLVideoElement} video - Vista previa.
 * @param {HTMLElement} zona - Elemento que reacciona al mouse (la tarjeta).
 */
function activarConMouse(video, zona) {
  // mouseenter / mouseleave: el puntero entra o sale de la zona.
  zona.addEventListener('mouseenter', () => reproducir(video));
  zona.addEventListener('mouseleave', () => pausar(video));

  // focusin: algún elemento de la zona recibió el foco (por ejemplo, con Tab).
  // Así quien navega con teclado también ve la vista previa.
  zona.addEventListener('focusin', () => reproducir(video));

  // focusout: el foco salió de un elemento. evento.relatedTarget es el
  // elemento que lo recibe; si sigue dentro de la zona, no pausamos.
  zona.addEventListener('focusout', (evento) => {
    if (!zona.contains(evento.relatedTarget)) {
      pausar(video);
    }
  });
}


// =========================================================================
// Móvil: reproducir el video más visible
// =========================================================================

// Cuánto se ve cada vista previa observada (de 0 a 1).
const visibilidadPorVideo = new Map();

// El "observador" avisa cuando cambia cuánto se ve un elemento.
// Se crea la primera vez que se necesita (ver obtenerObservador).
let observador = null;


/**
 * Se ejecuta cada vez que cambia la parte visible de alguna vista previa.
 * Actualiza el registro y reproduce solo la más visible.
 * @param {IntersectionObserverEntry[]} entradas - Un aviso por cada video que cambió.
 */
function alCambiarVisibilidad(entradas) {
  // 1. Guardamos cuánto se ve ahora cada video que cambió.
  //    intersectionRatio va de 0 (nada) a 1 (completo).
  for (const entrada of entradas) {
    visibilidadPorVideo.set(entrada.target, entrada.isIntersecting ? entrada.intersectionRatio : 0);
  }

  // 2. Buscamos el más visible entre los que superan el mínimo.
  let elegido = null;
  let mayorVisibilidad = 0;
  for (const [video, visibilidad] of visibilidadPorVideo) {
    if (visibilidad >= VISIBILIDAD_MINIMA && visibilidad > mayorVisibilidad) {
      elegido = video;
      mayorVisibilidad = visibilidad;
    }
  }

  // 3. Reproducimos el elegido (reproducir() pausa el anterior).
  //    Si ninguno se ve lo suficiente, pausamos el que estuviera activo.
  if (elegido) {
    reproducir(elegido);
  } else if (videoActivo) {
    pausar(videoActivo);
  }
}


/**
 * Devuelve el observador compartido, creándolo si todavía no existe.
 * @returns {IntersectionObserver} El observador de vistas previas.
 */
function obtenerObservador() {
  if (!observador) {
    // threshold: en qué porcentajes de visibilidad queremos recibir aviso.
    // Varios valores permiten comparar qué video se ve más.
    observador = new IntersectionObserver(alCambiarVisibilidad, {
      threshold: [0, 0.25, 0.5, 0.6, 0.75, 0.9, 1],
    });
  }
  return observador;
}


// =========================================================================
// Funciones públicas de las vistas previas
// =========================================================================

/**
 * Activa la reproducción automática de una vista previa según el dispositivo:
 * con mouse, al pasar por la zona; en táctil, al entrar en pantalla.
 * Con "reducir movimiento" no hace nada: se queda el póster.
 * @param {HTMLVideoElement} video - Vista previa silenciada.
 * @param {HTMLElement} zona - Elemento que reacciona al mouse (la tarjeta completa).
 */
export function activarVistaPrevia(video, zona) {
  if (consultaMovimiento.matches) {
    return;
  }
  if (consultaMouse.matches) {
    activarConMouse(video, zona);
  } else {
    obtenerObservador().observe(video);
  }
}


/**
 * Olvida todas las vistas previas. Se llama antes de volver a dibujar las
 * tarjetas (al cambiar de sector), porque las tarjetas viejas desaparecen.
 * Los eventos de mouse se van solos junto con sus tarjetas.
 */
export function reiniciarVistasPrevias() {
  // El "?." evita un error si el observador todavía no se creó.
  observador?.disconnect();
  visibilidadPorVideo.clear();
  videoActivo = null;
}


// =========================================================================
// Visor de video
// =========================================================================

// Referencias a las partes del visor, definidas en index.html.
// Los módulos se ejecutan cuando el HTML ya está listo, así que existen.
const dialogo = document.getElementById('visor-video');
const titulo = document.getElementById('visor-titulo');
const reproductor = document.getElementById('visor-reproductor');
const pie = document.getElementById('visor-pie');
const enlace = document.getElementById('visor-enlace');

// Elemento que tenía el foco antes de abrir el visor (el botón de la tarjeta).
// Al cerrar le devolvemos el foco, para que quien usa teclado no se pierda.
let elementoAnterior = null;

// Elementos que pueden recibir foco con Tab dentro del visor.
const SELECTOR_ENFOCABLES = 'button, a[href], video[controls]';


/**
 * Devuelve los elementos del visor que pueden recibir foco y están visibles.
 * @returns {HTMLElement[]} Lista en el orden del documento.
 */
function obtenerEnfocables() {
  return [...dialogo.querySelectorAll(SELECTOR_ENFOCABLES)]
    // offsetParent es null si el elemento (o un padre) está oculto,
    // por ejemplo el enlace "Visitar sitio" en los proyectos privados.
    .filter((elemento) => elemento.offsetParent !== null);
}


/**
 * Mantiene el foco dentro del visor: al pulsar Tab en el último elemento
 * vuelve al primero, y con Shift+Tab en el primero salta al último.
 * (<dialog> ya deja inerte el resto de la página; esto evita además que el
 * foco se escape a la barra del navegador).
 * @param {KeyboardEvent} evento - Tecla pulsada dentro del visor.
 */
function atraparFoco(evento) {
  if (evento.key !== 'Tab') {
    return;
  }
  const enfocables = obtenerEnfocables();
  const primero = enfocables[0];
  const ultimo = enfocables[enfocables.length - 1];

  if (evento.shiftKey && document.activeElement === primero) {
    // Shift+Tab en el primero: vamos al último.
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    // Tab en el último: volvemos al primero.
    evento.preventDefault();
    primero.focus();
  }
}


/**
 * Prepara los eventos del visor: cerrar con el botón "Cerrar", con un clic
 * afuera o con Escape, y mantener el foco adentro. Se llama una sola vez.
 */
export function iniciarVisor() {
  // Botón "Cerrar".
  document.getElementById('visor-cerrar').addEventListener('click', () => dialogo.close());

  // Clic en el fondo oscuro (fuera del contenido): también cierra.
  // El contenido ocupa todo el <dialog>, así que si el clic tiene como
  // destino el propio <dialog>, fue en el fondo (::backdrop).
  dialogo.addEventListener('click', (evento) => {
    if (evento.target === dialogo) {
      dialogo.close();
    }
  });

  // Tab y Shift+Tab: el foco no sale del visor.
  dialogo.addEventListener('keydown', atraparFoco);

  // El evento "close" ocurre siempre al cerrar, sea con el botón, con el clic
  // afuera o con Escape (que el <dialog> maneja solo).
  dialogo.addEventListener('close', () => {
    // Detenemos el video y quitamos su fuente para que deje de descargarse.
    reproductor.pause();
    reproductor.removeAttribute('src');
    reproductor.load();
    // Devolvemos el foco al botón de la tarjeta que abrió el visor.
    elementoAnterior?.focus();
  });
}


/**
 * Abre el visor con el video completo de un proyecto.
 * @param {object} proyecto - Un objeto de projects.json (usa nombre, video, poster y url).
 */
export function abrirVisor(proyecto) {
  // Recordamos quién tenía el foco, para devolvérselo al cerrar.
  elementoAnterior = document.activeElement;

  // Pausamos la vista previa que estuviera en movimiento detrás.
  if (videoActivo) {
    pausar(videoActivo);
  }

  // Título de la ventana. textContent: inserta texto plano, nunca HTML.
  titulo.textContent = proyecto.nombre;

  // Póster y video completo (la versión web; con sonido si el video lo tiene).
  reproductor.poster = proyecto.poster;
  reproductor.src = proyecto.video;
  // Nombre accesible del reproductor para lectores de pantalla.
  reproductor.setAttribute('aria-label', `Video de ${proyecto.nombre}`);

  // Enlace "Visitar sitio": solo si el proyecto tiene url (los privados no).
  if (proyecto.url) {
    enlace.href = proyecto.url;
    enlace.setAttribute('aria-label', `Visitar sitio de ${proyecto.nombre} (se abre en una pestaña nueva)`);
    pie.hidden = false;
  } else {
    pie.hidden = true;
  }

  // showModal() abre la ventana encima de todo, deja inerte el resto de la
  // página y mueve el foco adentro (al primer elemento enfocable: "Cerrar").
  dialogo.showModal();

  // Reproducimos de una vez: la persona hizo clic, así que el navegador lo
  // permite. Si aun así lo bloquea, quedan los controles.
  reproductor.play().catch(() => {});
}
