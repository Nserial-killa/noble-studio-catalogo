/* =========================================================================
   main.js — Punto de entrada del catálogo.
   Responsabilidades:
     1. Cargar los datos (categorías y proyectos) desde los archivos JSON.
     2. Dibujar las tarjetas de sector (los filtros de la portada).
     3. Leer el sector de la URL y mostrar la vista correspondiente:
        destacado (solo en "Todos"), grupos de proyectos y aviso de enlace.
     4. Reaccionar a los clics en los sectores, al botón "atrás" del
        navegador y al botón "Copiar enlace".
   La lógica concreta vive en filters.js (datos + URL), render.js (HTML)
   y video.js (vistas previas + visor).
   ========================================================================= */

// Funciones de filtros y URL.
import {
  CATEGORIA_TODOS,
  agruparPorCategoria,
  obtenerCategoriasConProyectos,
  leerCategoriaDeUrl,
  escribirCategoriaEnUrl,
  construirEnlaceDeVista,
} from './filters.js';

// Funciones que dibujan contenido en la página.
import {
  renderizarSectores,
  marcarSectorActivo,
  renderizarDestacado,
  renderizarGrupos,
  mostrarEnlaceDeVista,
  anunciarResultado,
  mostrarError,
} from './render.js';

// Funciones de video.
import { iniciarVisor, reiniciarVistasPrevias } from './video.js';


// Rutas de los archivos de datos (relativas a index.html).
const RUTA_CATEGORIAS = 'data/categories.json';
const RUTA_PROYECTOS = 'data/projects.json';

// Referencias a los elementos del HTML donde vamos a trabajar.
// Las obtenemos una sola vez para no buscarlas cada vez que cambia el sector.
const contenedorSectores = document.getElementById('sectores');
const seccionDestacado = document.getElementById('destacado');
const contenedorDestacado = document.getElementById('destacado-contenido');
const contenedorGrupos = document.getElementById('grupos');
const elementoEnlace = document.getElementById('enlace-vista');
const botonCopiar = document.getElementById('copiar-enlace');
const elementoEstadoCopia = document.getElementById('estado-copia');
const elementoEstado = document.getElementById('estado');
const elementoError = document.getElementById('mensaje-error');


/**
 * Descarga un archivo JSON y lo convierte en un objeto de JavaScript.
 * Lanza un error si el archivo no existe o no se puede leer.
 * @param {string} ruta - Ruta del archivo JSON.
 * @returns {Promise<any>} Los datos ya convertidos.
 */
async function cargarJson(ruta) {
  // fetch pide el archivo al servidor. Por eso el sitio necesita un servidor
  // local: abriendo index.html con doble clic (file://) fetch no funciona.
  const respuesta = await fetch(ruta);

  // respuesta.ok es false si el servidor respondió con error (por ejemplo, 404).
  if (!respuesta.ok) {
    throw new Error(`No se pudo cargar ${ruta} (código ${respuesta.status}).`);
  }

  // Convierte el texto JSON en un objeto o arreglo de JavaScript.
  return respuesta.json();
}


/**
 * Prepara el botón "Copiar enlace" del aviso de enlace.
 * Copia el texto que se muestra en ese momento y confirma con un mensaje.
 */
function activarBotonCopiar() {
  // Guardamos el temporizador para poder reiniciarlo si se copia dos veces seguidas.
  let temporizador;

  botonCopiar.addEventListener('click', async () => {
    try {
      // navigator.clipboard escribe en el portapapeles. Solo funciona en
      // páginas seguras (https o localhost); si falla, vamos al catch.
      await navigator.clipboard.writeText(elementoEnlace.textContent);
      elementoEstadoCopia.textContent = 'Enlace copiado.';
    } catch {
      elementoEstadoCopia.textContent = 'No se pudo copiar: seleccioná el enlace y copialo a mano.';
    }

    // Borramos el mensaje a los 4 segundos.
    clearTimeout(temporizador);
    temporizador = setTimeout(() => {
      elementoEstadoCopia.textContent = '';
    }, 4000);
  });
}


/**
 * Función principal: prepara todo el catálogo.
 * Es "async" porque debe esperar a que los datos se descarguen.
 */
async function iniciar() {
  // El visor de video y el botón de copiar no dependen de los datos.
  iniciarVisor();
  activarBotonCopiar();

  // Variables que guardarán los datos descargados.
  let categorias;
  let proyectos;

  // try/catch: si algo falla al cargar, mostramos un mensaje en vez de romper la página.
  try {
    // Promise.all descarga ambos archivos al mismo tiempo (más rápido que uno tras otro).
    [categorias, proyectos] = await Promise.all([
      cargarJson(RUTA_CATEGORIAS),
      cargarJson(RUTA_PROYECTOS),
    ]);
  } catch (error) {
    // Dejamos el detalle técnico en la consola para quien esté depurando.
    console.error(error);
    mostrarError(
      elementoError,
      'No pudimos cargar el catálogo. Si lo estás viendo en local, abrilo con un servidor (ver README).'
    );
    // Salimos de la función: sin datos no hay nada más que hacer.
    return;
  }

  // Mapa slug -> nombre, para traducir "ecommerce" a "E-commerce" rápidamente.
  const nombresPorSlug = new Map(
    categorias.map((categoria) => [categoria.slug, categoria.nombre])
  );

  // Proyectos agrupados por sector (se calcula una sola vez).
  const proyectosPorCategoria = agruparPorCategoria(proyectos);

  // Solo se muestran los sectores con al menos un proyecto.
  const categoriasVisibles = obtenerCategoriasConProyectos(categorias, proyectosPorCategoria);

  // Lista de slugs válidos, usada para comprobar lo que venga en la URL.
  const slugsValidos = categoriasVisibles.map((categoria) => categoria.slug);

  // El proyecto destacado (el primero con destacado: true), o undefined si no hay.
  const proyectoDestacado = proyectos.find((proyecto) => proyecto.destacado);

  // Total de proyectos que se ven en "Todos" (solo los de sectores visibles).
  const total = categoriasVisibles.reduce(
    (suma, categoria) => suma + proyectosPorCategoria.get(categoria.slug).length,
    0
  );


  /**
   * Muestra la vista de un sector: destacado, grupos, tarjeta activa,
   * aviso de enlace y anuncio para lectores de pantalla.
   * Se define aquí dentro porque usa los datos ya cargados.
   * @param {string} slug - Sector a mostrar ("todos" o un slug).
   */
  function mostrarCategoria(slug) {
    const esTodos = slug === CATEGORIA_TODOS;

    // 0. Las tarjetas viejas van a desaparecer: olvidamos sus vistas previas.
    reiniciarVistasPrevias();

    // 1. Destacado: solo en "Todos". Con null, la sección se oculta.
    renderizarDestacado(
      seccionDestacado,
      contenedorDestacado,
      esTodos ? proyectoDestacado ?? null : null,
      nombresPorSlug
    );

    // 2. Grupos: todos los sectores visibles, o solo el elegido.
    const categoriasAMostrar = esTodos
      ? categoriasVisibles
      : categoriasVisibles.filter((categoria) => categoria.slug === slug);
    renderizarGrupos(contenedorGrupos, categoriasAMostrar, proyectosPorCategoria);

    // 3. Marcamos la tarjeta de sector correspondiente como activa.
    marcarSectorActivo(contenedorSectores, slug);

    // 4. Actualizamos el enlace que se puede copiar y mandar al cliente.
    mostrarEnlaceDeVista(elementoEnlace, construirEnlaceDeVista(slug));

    // 5. Anunciamos el resultado (útil para lectores de pantalla).
    const cantidad = esTodos ? total : proyectosPorCategoria.get(slug).length;
    anunciarResultado(elementoEstado, cantidad, esTodos ? null : nombresPorSlug.get(slug));
  }


  // Dibujamos las tarjetas de sector. La función que pasamos se ejecuta
  // cada vez que alguien elige un sector.
  renderizarSectores(
    contenedorSectores,
    categoriasVisibles,
    proyectosPorCategoria,
    total,
    (slugElegido) => {
      // Guardamos la elección en la URL (?categoria=...) para poder compartirla.
      escribirCategoriaEnUrl(slugElegido);
      // Y mostramos ese sector.
      mostrarCategoria(slugElegido);
    }
  );

  // Al cargar la página, mostramos el sector que diga la URL (o "Todos").
  mostrarCategoria(leerCategoriaDeUrl(slugsValidos));

  // Evento "popstate": ocurre cuando se pulsa "atrás" o "adelante" en el
  // navegador. Volvemos a leer la URL y mostramos ese sector.
  window.addEventListener('popstate', () => {
    mostrarCategoria(leerCategoriaDeUrl(slugsValidos));
  });
}


// Arrancamos el catálogo.
iniciar();
