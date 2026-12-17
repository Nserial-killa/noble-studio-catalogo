/* =========================================================================
   filters.js — Lógica de los filtros por sector, sin tocar el HTML:
     - Agrupar los proyectos por categoría.
     - Decidir qué sectores mostrar (solo los que tienen proyectos).
     - Leer y escribir el sector elegido en la URL (?categoria=slug).
     - Construir el enlace de la vista actual (para el aviso de enlace).
   Todo lo que dibuja en la página está en render.js.
   ========================================================================= */


// Nombre del parámetro de la URL. Ejemplo: /?categoria=portafolios
const PARAMETRO_URL = 'categoria';

// Valor especial que representa "mostrar todos los proyectos".
// Se exporta para que main.js y render.js puedan compararlo.
export const CATEGORIA_TODOS = 'todos';


/**
 * Agrupa los proyectos por su categoría, conservando el orden de projects.json.
 * Ejemplo de resultado: Map { "portafolios" => [proyecto, proyecto, proyecto], ... }
 * @param {Array<{categoria: string}>} proyectos - Todos los proyectos.
 * @returns {Map<string, Array<object>>} Mapa slug -> proyectos de esa categoría.
 */
export function agruparPorCategoria(proyectos) {
  // Un Map es como un objeto, pero pensado para buscar por clave.
  const grupos = new Map();

  for (const proyecto of proyectos) {
    // Si es el primer proyecto de esa categoría, creamos su lista vacía.
    if (!grupos.has(proyecto.categoria)) {
      grupos.set(proyecto.categoria, []);
    }
    // Agregamos el proyecto a la lista de su categoría.
    grupos.get(proyecto.categoria).push(proyecto);
  }

  return grupos;
}


/**
 * Devuelve solo las categorías que tienen al menos un proyecto.
 * Mantiene el orden de categories.json (que es el orden de tarjetas y grupos).
 * @param {Array<{slug: string}>} categorias - Todas las categorías.
 * @param {Map<string, Array<object>>} proyectosPorCategoria - Resultado de agruparPorCategoria.
 * @returns {Array<object>} Categorías con uno o más proyectos.
 */
export function obtenerCategoriasConProyectos(categorias, proyectosPorCategoria) {
  // Nos quedamos con las categorías cuyo slug aparece en el mapa de grupos.
  return categorias.filter((categoria) => proyectosPorCategoria.has(categoria.slug));
}


/**
 * Lee el sector que viene en la URL.
 * Si no hay parámetro o el valor no es válido, devuelve "todos".
 * @param {string[]} slugsValidos - Slugs de los sectores visibles.
 * @returns {string} Slug del sector a mostrar.
 */
export function leerCategoriaDeUrl(slugsValidos) {
  // URLSearchParams facilita leer los parámetros de "?clave=valor".
  const parametros = new URLSearchParams(window.location.search);
  const valor = parametros.get(PARAMETRO_URL);

  // Solo aceptamos el valor si es un sector visible.
  // Así, ?categoria=inventada o un sector sin proyectos muestra "Todos".
  if (valor && slugsValidos.includes(valor)) {
    return valor;
  }
  return CATEGORIA_TODOS;
}


/**
 * Construye el enlace completo de una vista, sin el "#..." del final.
 * Con "todos" el enlace queda limpio (sin ?categoria=).
 * @param {string} slug - Sector de la vista.
 * @returns {string} Enlace absoluto, listo para copiar y compartir.
 */
export function construirEnlaceDeVista(slug) {
  // Partimos de la dirección actual de la página.
  const url = new URL(window.location.href);

  // Quitamos el ancla (por ejemplo #contacto): no tiene sentido compartirla.
  url.hash = '';

  if (slug === CATEGORIA_TODOS) {
    // Sin filtro: eliminamos el parámetro.
    url.searchParams.delete(PARAMETRO_URL);
  } else {
    // Con filtro: lo agregamos o reemplazamos.
    url.searchParams.set(PARAMETRO_URL, slug);
  }

  return url.href;
}


/**
 * Escribe el sector elegido en la URL sin recargar la página.
 * @param {string} slug - Sector elegido.
 */
export function escribirCategoriaEnUrl(slug) {
  // Usamos la misma construcción que el aviso de enlace.
  const nuevoEnlace = construirEnlaceDeVista(slug);

  // Si la URL no cambió (clic en el sector ya activo), no hacemos nada,
  // para no llenar el historial con entradas repetidas.
  if (nuevoEnlace === window.location.href) {
    return;
  }

  // pushState cambia la URL y crea una entrada en el historial,
  // así el botón "atrás" del navegador vuelve al sector anterior.
  history.pushState({}, '', nuevoEnlace);
}
