/* =========================================================================
   main.js — Punto de entrada del catálogo.
   Responsabilidades:
     1. Cargar los datos (categorías y proyectos) desde los archivos JSON.
     2. Dibujar los botones de filtro (la barra fija de sectores).
     3. Leer el sector de la URL y mostrar la vista correspondiente:
        destacado (solo en "Todos") y grupos de proyectos.
     4. Reaccionar a los clics en los filtros y al botón "atrás" del navegador.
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
} from './filters.js';

// Funciones que dibujan contenido en la página.
import {
  renderizarFiltros,
  marcarFiltroActivo,
  renderizarDestacado,
  renderizarGrupos,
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
const barraFiltros = document.getElementById('barra-filtros');
const contenedorFiltros = document.getElementById('filtros');
const elementoContenido = document.getElementById('contenido');
const seccionDestacado = document.getElementById('destacado');
const contenedorDestacado = document.getElementById('destacado-contenido');
const contenedorGrupos = document.getElementById('grupos');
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
 * Si la persona ya bajó más allá del comienzo de los proyectos, sube hasta
 * ese punto (justo debajo de la barra fija), para que vea el resultado del
 * filtro desde el principio. Si todavía está arriba, no mueve nada.
 */
function subirAlContenidoSiHaceFalta() {
  // Posición en la página donde el contenido queda justo bajo la barra fija.
  // getBoundingClientRect().top es relativo a la ventana; sumándole
  // window.scrollY obtenemos la posición respecto del inicio de la página.
  const destino = elementoContenido.getBoundingClientRect().top + window.scrollY - barraFiltros.offsetHeight;

  if (window.scrollY > destino) {
    // Con "reducir movimiento" el salto es instantáneo; si no, suave.
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: destino, behavior: reducir ? 'auto' : 'smooth' });
  }
}


/**
 * Función principal: prepara todo el catálogo.
 * Es "async" porque debe esperar a que los datos se descarguen.
 */
async function iniciar() {
  // El visor de video no depende de los datos.
  iniciarVisor();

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
   * Muestra la vista de un sector: destacado, grupos, filtro activo
   * y anuncio para lectores de pantalla.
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

    // 3. Marcamos el botón de filtro correspondiente como activo.
    marcarFiltroActivo(contenedorFiltros, slug);

    // 4. Anunciamos el resultado (útil para lectores de pantalla).
    const cantidad = esTodos ? total : proyectosPorCategoria.get(slug).length;
    anunciarResultado(elementoEstado, cantidad, esTodos ? null : nombresPorSlug.get(slug));
  }


  // Dibujamos los botones de filtro. La función que pasamos se ejecuta
  // cada vez que alguien elige un sector.
  renderizarFiltros(contenedorFiltros, categoriasVisibles, (slugElegido) => {
    // Guardamos la elección en la URL (?categoria=...) para poder compartirla.
    escribirCategoriaEnUrl(slugElegido);
    // Mostramos ese sector.
    mostrarCategoria(slugElegido);
    // Y, si hace falta, subimos al comienzo de los proyectos.
    subirAlContenidoSiHaceFalta();
  });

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
