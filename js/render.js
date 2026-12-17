/* =========================================================================
   render.js — Funciones que dibujan contenido en la página:
     - Tarjetas de sector (los filtros de la portada).
     - Proyecto destacado.
     - Grupos por sector, con sus tarjetas de proyecto.
     - Aviso de enlace, mensaje de estado y mensaje de error.
   Regla de seguridad: los datos del JSON se insertan SIEMPRE con
   textContent, propiedades (como .href) o setAttribute, nunca con innerHTML.
   Así, aunque un texto contenga "<script>", se muestra como texto y no se ejecuta.
   ========================================================================= */

// Valor que representa la vista "Todos".
import { CATEGORIA_TODOS } from './filters.js';
// Funciones de video: activar las vistas previas y abrir el visor.
import { activarVistaPrevia, abrirVisor } from './video.js';


// Textos visibles de cada tipo de proyecto (el JSON guarda la versión corta).
const ETIQUETAS_TIPO = {
  cliente: 'Cliente',
  concepto: 'Concepto',
  privado: 'Acceso privado',
};

// Textos de la tarjeta "Todos". No vienen del JSON porque no es una categoría real.
const NOMBRE_TODOS = 'Todos los proyectos';
const DESCRIPCION_TODOS = 'El catálogo completo, ordenado por sector.';


// =========================================================================
// Utilidades
// =========================================================================

/**
 * Crea un elemento HTML con clases y texto opcionales.
 * Evita repetir las mismas tres líneas en cada parte de la página.
 * @param {string} etiqueta - Nombre de la etiqueta HTML (p, h2, span...).
 * @param {string} [clases] - Clases CSS a aplicar.
 * @param {string} [texto] - Texto que tendrá el elemento (siempre como texto plano).
 * @returns {HTMLElement} El elemento creado.
 */
function crearElemento(etiqueta, clases = '', texto = '') {
  const elemento = document.createElement(etiqueta);
  // Solo asignamos clases y texto si nos los pasaron.
  if (clases) elemento.className = clases;
  if (texto) elemento.textContent = texto;
  return elemento;
}


/**
 * Da formato al contador de proyectos, con dos dígitos y en singular o plural.
 * Ejemplos: 1 -> "01 proyecto", 3 -> "03 proyectos".
 * @param {number} cantidad - Número de proyectos.
 * @returns {string} Texto del contador.
 */
function formatearContador(cantidad) {
  // padStart(2, '0') rellena con un cero a la izquierda hasta tener 2 cifras.
  const numero = String(cantidad).padStart(2, '0');
  const palabra = cantidad === 1 ? 'proyecto' : 'proyectos';
  return `${numero} ${palabra}`;
}


/**
 * Crea el ícono de "reproducir" (un triángulo) como SVG.
 * Los SVG se crean con createElementNS porque pertenecen a otro "espacio
 * de nombres" distinto del HTML.
 * @param {number} [tamano] - Ancho y alto del ícono en píxeles (10 por defecto).
 * @returns {SVGElement} El ícono, oculto para lectores de pantalla.
 */
function crearIconoReproducir(tamano = 10) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('width', String(tamano));
  svg.setAttribute('height', String(tamano));
  // aria-hidden: el ícono es decorativo; el botón ya tiene su nombre.
  svg.setAttribute('aria-hidden', 'true');

  // Triángulo apuntando a la derecha, del color del texto (currentColor).
  const triangulo = document.createElementNS(NS, 'path');
  triangulo.setAttribute('d', 'M2 1l9 5-9 5z');
  triangulo.setAttribute('fill', 'currentColor');

  svg.append(triangulo);
  return svg;
}


// =========================================================================
// Videos y enlaces de cada proyecto
// =========================================================================

/**
 * Crea el bloque de video de un proyecto: un <button> que contiene la vista
 * previa silenciada y que, al pulsarlo, abre el video completo en el visor.
 * La reproducción automática NO se activa aquí, sino en quien lo usa (con
 * activarVistaPrevia), porque necesita saber cuál es la zona del mouse.
 * @param {object} proyecto - Un objeto de projects.json.
 * @param {string} rutaVideo - Video a usar como vista previa (previa o web).
 * @param {string} [clasesExtra] - Clases adicionales para el botón.
 * @returns {HTMLButtonElement} El bloque listo para insertar.
 */
function crearMedio(proyecto, rutaVideo, clasesExtra = '') {
  const boton = crearElemento('button', `medio ${clasesExtra}`.trim());
  boton.type = 'button';
  // Nombre accesible del botón: dice qué hace y de qué proyecto.
  boton.setAttribute('aria-label', `Ver video completo de ${proyecto.nombre}`);
  boton.addEventListener('click', () => abrirVisor(proyecto));

  // --- Video de vista previa ---
  const video = document.createElement('video');
  video.src = rutaVideo;
  // Póster: la imagen que se ve antes de que el video empiece.
  video.poster = proyecto.poster;
  // Silenciado (obligatorio para que el navegador permita reproducirlo solo).
  // La propiedad y el atributo: algunos navegadores de iPhone solo miran el atributo.
  video.muted = true;
  video.setAttribute('muted', '');
  // En iPhone, sin playsinline el video saltaría a pantalla completa.
  video.playsInline = true;
  // Vuelve a empezar al terminar.
  video.loop = true;
  // preload="none": no descarga nada hasta que se reproduce (cuando entra en pantalla).
  video.preload = 'none';
  // Texto alternativo del video. Además lo ocultamos (aria-hidden) porque el
  // botón que lo contiene ya se anuncia como "Ver video completo de ...":
  // así el lector de pantalla no lo lee dos veces.
  video.setAttribute('aria-label', `Vista previa de ${proyecto.nombre}`);
  video.setAttribute('aria-hidden', 'true');

  // --- Etiqueta "Ver video" en la esquina ---
  const etiqueta = crearElemento('span', 'medio__etiqueta');
  etiqueta.append(crearIconoReproducir(), document.createTextNode('Ver video'));

  // --- Botón de play grande y centrado ---
  // Solo se ve con "reducir movimiento" activado (ver css/styles.css), porque
  // en ese caso la vista previa no se mueve sola y hace falta una señal clara.
  const play = crearElemento('span', 'medio__play');
  play.append(crearIconoReproducir(22));

  boton.append(video, play, etiqueta);
  return boton;
}


/**
 * Crea la acción principal de una tarjeta:
 *   - con url: enlace "Ver proyecto" que abre el sitio en una pestaña nueva;
 *   - sin url (proyectos privados): botón "Ver video" que abre el visor.
 * @param {object} proyecto - Un objeto de projects.json.
 * @returns {HTMLElement} Enlace o botón.
 */
function crearAccion(proyecto) {
  if (proyecto.url) {
    const enlace = crearElemento('a', 'enlace-proyecto', 'Ver proyecto');
    enlace.href = proyecto.url;
    // Se abre en una pestaña nueva.
    enlace.target = '_blank';
    // noopener/noreferrer: la pestaña nueva no puede controlar esta página
    // ni recibe información de dónde viene el visitante.
    enlace.rel = 'noopener noreferrer';
    // Texto completo para lectores de pantalla ("Ver proyecto" solo no dice cuál).
    enlace.setAttribute(
      'aria-label',
      `Ver proyecto ${proyecto.nombre} (se abre en una pestaña nueva)`
    );
    return enlace;
  }

  // Proyecto privado: no hay sitio que visitar, mostramos el video.
  const boton = crearElemento('button', 'enlace-proyecto', 'Ver video');
  boton.type = 'button';
  boton.setAttribute('aria-label', `Ver video de ${proyecto.nombre}`);
  boton.addEventListener('click', () => abrirVisor(proyecto));
  return boton;
}


// =========================================================================
// Tarjetas de sector (filtros)
// =========================================================================

/**
 * Crea las tarjetas de sector: "Todos los proyectos" + una por categoría visible.
 * @param {HTMLElement} contenedor - Elemento donde van las tarjetas (#sectores).
 * @param {Array<{slug: string, nombre: string, descripcion: string}>} categorias - Sectores con proyectos.
 * @param {Map<string, Array<object>>} proyectosPorCategoria - Proyectos agrupados por slug.
 * @param {number} total - Cantidad total de proyectos (para la tarjeta "Todos").
 * @param {(slug: string) => void} alSeleccionar - Función que se llama al elegir un sector.
 */
export function renderizarSectores(contenedor, categorias, proyectosPorCategoria, total, alSeleccionar) {
  // Opciones a dibujar: primero "Todos", luego cada sector con su cantidad.
  const opciones = [
    { slug: CATEGORIA_TODOS, nombre: NOMBRE_TODOS, descripcion: DESCRIPCION_TODOS, cantidad: total },
    ...categorias.map((categoria) => ({
      ...categoria, // Copia slug, nombre y descripcion.
      cantidad: proyectosPorCategoria.get(categoria.slug).length,
    })),
  ];

  // Creamos un <button> por opción.
  const botones = opciones.map((opcion) => {
    const boton = crearElemento('button', 'sector');
    // type="button" evita comportamientos de formulario por defecto.
    boton.type = 'button';
    // La tarjeta "Todos" lleva una clase extra: en móvil ocupa todo el ancho.
    if (opcion.slug === CATEGORIA_TODOS) {
      boton.classList.add('sector--todos');
    }
    // Guardamos el slug en un atributo data-* para saber qué tarjeta es.
    boton.dataset.slug = opcion.slug;
    // aria-pressed indica si la tarjeta está activa; empieza en "false".
    boton.setAttribute('aria-pressed', 'false');

    // Contenido: contador, nombre y descripción.
    boton.append(
      crearElemento('span', 'sector__contador', formatearContador(opcion.cantidad)),
      crearElemento('span', 'sector__nombre', opcion.nombre),
      crearElemento('span', 'sector__descripcion', opcion.descripcion)
    );

    // Al hacer clic (o pulsar Enter/Espacio, que los botones ya soportan)
    // avisamos a main.js qué sector se eligió.
    boton.addEventListener('click', () => alSeleccionar(opcion.slug));
    return boton;
  });

  // Reemplazamos el contenido de una sola vez.
  contenedor.replaceChildren(...botones);
}


/**
 * Marca como activa la tarjeta del sector indicado y desmarca las demás.
 * El CSS pinta la tarjeta activa leyendo aria-pressed="true".
 * @param {HTMLElement} contenedor - Elemento que contiene las tarjetas.
 * @param {string} slugActivo - Sector seleccionado.
 */
export function marcarSectorActivo(contenedor, slugActivo) {
  for (const boton of contenedor.querySelectorAll('.sector')) {
    // true solo para la tarjeta cuyo slug coincide.
    boton.setAttribute('aria-pressed', String(boton.dataset.slug === slugActivo));
  }
}


// =========================================================================
// Proyecto destacado
// =========================================================================

/**
 * Dibuja el proyecto destacado, o oculta la sección si no hay que mostrarlo
 * (en las vistas de un solo sector).
 * @param {HTMLElement} seccion - La <section id="destacado">.
 * @param {HTMLElement} contenedor - Su contenido (#destacado-contenido).
 * @param {object|null} proyecto - El proyecto destacado, o null para ocultar.
 * @param {Map<string, string>} nombresPorSlug - Mapa slug -> nombre de la categoría.
 */
export function renderizarDestacado(seccion, contenedor, proyecto, nombresPorSlug) {
  // Sin proyecto: vaciamos y ocultamos la sección.
  if (!proyecto) {
    contenedor.replaceChildren();
    seccion.hidden = true;
    return;
  }

  // --- Columna izquierda: video grande ---
  // Aquí usamos la versión web (no la vista previa liviana), porque se ve
  // mucho más grande y la vista previa de 480 px se vería borrosa.
  const medio = crearMedio(proyecto, proyecto.video, 'destacado__medio');
  // Aquí la zona del mouse es el propio video (no hay tarjeta alrededor).
  activarVistaPrevia(medio.querySelector('video'), medio);

  // --- Columna derecha: textos ---
  const textos = crearElemento('div');

  // Etiqueta en mono dorado: "Proyecto destacado · Cliente".
  const tipo = ETIQUETAS_TIPO[proyecto.tipo] ?? proyecto.tipo;
  const etiqueta = crearElemento(
    'p',
    'font-mono text-xs uppercase tracking-[0.12em] text-dorado-texto',
    `Proyecto destacado · ${tipo}`
  );

  // Nombre del proyecto. Es <h2>: título de esta sección.
  const titulo = crearElemento(
    'h2',
    'mt-4 text-[32px] font-semibold leading-tight tracking-[-0.02em] md:text-[40px]',
    proyecto.nombre
  );
  // Este id conecta el título con aria-labelledby de la <section>.
  titulo.id = 'titulo-destacado';

  // Descripción.
  const descripcion = crearElemento('p', 'mt-4 text-lg text-secundario', proyecto.descripcion);

  // Ficha de 3 columnas: Sector, Alcance, Año. <dl> es la etiqueta para
  // pares "nombre del dato / valor"; cada par va en un <div>.
  const ficha = crearElemento('dl', 'ficha mt-8');
  const datos = [
    ['Sector', nombresPorSlug.get(proyecto.categoria) ?? proyecto.categoria],
    ['Alcance', proyecto.alcance],
    ['Año', String(proyecto.anio)],
  ];
  for (const [nombre, valor] of datos) {
    const par = crearElemento('div');
    par.append(crearElemento('dt', '', nombre), crearElemento('dd', '', valor));
    ficha.append(par);
  }
  // El año va en mono, como el resto de los números del diseño.
  ficha.lastElementChild.querySelector('dd').classList.add('font-mono');

  // Botón oscuro "Visitar sitio" (o "Ver video" si el proyecto no tuviera url).
  let accion;
  if (proyecto.url) {
    accion = crearElemento('a', 'boton boton--oscuro boton--accion mt-8', 'Visitar sitio');
    accion.href = proyecto.url;
    accion.target = '_blank';
    accion.rel = 'noopener noreferrer';
    accion.setAttribute('aria-label', `Visitar sitio de ${proyecto.nombre} (se abre en una pestaña nueva)`);
  } else {
    accion = crearElemento('button', 'boton boton--oscuro boton--accion mt-8', 'Ver video');
    accion.type = 'button';
    accion.addEventListener('click', () => abrirVisor(proyecto));
  }

  textos.append(etiqueta, titulo, descripcion, ficha, accion);

  // Insertamos ambas columnas y mostramos la sección.
  contenedor.replaceChildren(medio, textos);
  seccion.hidden = false;
}


// =========================================================================
// Grupos por sector y tarjetas de proyecto
// =========================================================================

/**
 * Construye la tarjeta (elemento <li>) de un proyecto.
 * @param {object} proyecto - Un objeto de projects.json.
 * @returns {HTMLLIElement} La tarjeta lista para insertar.
 */
function crearTarjeta(proyecto) {
  // <li>: cada tarjeta es un elemento de la lista del grupo.
  const item = document.createElement('li');

  // <article>: contenido independiente con sentido propio (un proyecto).
  const tarjeta = crearElemento('article', 'tarjeta');
  // Asociamos el artículo con su título para lectores de pantalla.
  const idTitulo = `titulo-${proyecto.id}`;
  tarjeta.setAttribute('aria-labelledby', idTitulo);

  // --- Video de vista previa (la versión liviana) ---
  const medio = crearMedio(proyecto, proyecto.previa);

  // --- Cuerpo ---
  const cuerpo = crearElemento('div', 'tarjeta__cuerpo');

  // Etiqueta de tipo: Cliente / Concepto / Acceso privado.
  const tipo = crearElemento('p', 'etiqueta-tipo', ETIQUETAS_TIPO[proyecto.tipo] ?? proyecto.tipo);

  // Título (21 px, peso 600). Es <h3> porque el nombre del sector es <h2>.
  const titulo = crearElemento('h3', 'text-[21px] font-semibold leading-snug', proyecto.nombre);
  titulo.id = idTitulo;

  // Descripción.
  const descripcion = crearElemento('p', 'text-[15px] leading-relaxed text-secundario', proyecto.descripcion);

  // --- Pie: tecnologías a la izquierda, acción a la derecha ---
  const pie = crearElemento('div', 'tarjeta__pie');
  const tecnologias = crearElemento('ul', 'tecnologias');
  // aria-label explica qué es la lista a lectores de pantalla.
  tecnologias.setAttribute('aria-label', 'Tecnologías');
  for (const tecnologia of proyecto.tecnologias ?? []) {
    tecnologias.append(crearElemento('li', '', tecnologia));
  }
  pie.append(tecnologias, crearAccion(proyecto));

  // Armamos la tarjeta en orden.
  cuerpo.append(tipo, titulo, descripcion, pie);
  tarjeta.append(medio, cuerpo);

  // La vista previa se reproduce al pasar el mouse por TODA la tarjeta
  // (en escritorio) o al entrar en pantalla (en móvil). Ver video.js.
  activarVistaPrevia(medio.querySelector('video'), tarjeta);
  item.append(tarjeta);
  return item;
}


/**
 * Dibuja los grupos de proyectos, uno por sector, reemplazando lo anterior.
 * @param {HTMLElement} contenedor - Elemento donde van los grupos (#grupos).
 * @param {Array<object>} categorias - Sectores a mostrar (todos, o solo el filtrado).
 * @param {Map<string, Array<object>>} proyectosPorCategoria - Proyectos agrupados por slug.
 */
export function renderizarGrupos(contenedor, categorias, proyectosPorCategoria) {
  const grupos = categorias.map((categoria) => {
    const proyectos = proyectosPorCategoria.get(categoria.slug) ?? [];

    // <section> por sector, nombrada por su título.
    const grupo = crearElemento('section');
    const idTitulo = `grupo-${categoria.slug}`;
    grupo.setAttribute('aria-labelledby', idTitulo);

    // --- Encabezado: borde superior de 2 px, nombre + contador a la izquierda
    //     y descripción a la derecha (debajo, en móvil). ---
    const encabezado = crearElemento(
      'div',
      'grupo__encabezado mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-10'
    );

    const izquierda = crearElemento('div');
    // Nombre del sector: 32 px, peso 600.
    const titulo = crearElemento(
      'h2',
      'text-[32px] font-semibold leading-tight tracking-[-0.02em]',
      categoria.nombre
    );
    titulo.id = idTitulo;
    // Contador en mono dorado (dorado de texto: 4.55:1 sobre el gris cálido).
    const contador = crearElemento(
      'p',
      'mt-1 font-mono text-sm text-dorado-texto',
      formatearContador(proyectos.length)
    );
    izquierda.append(titulo, contador);

    // Descripción del sector, alineada a la derecha desde md.
    const descripcion = crearElemento(
      'p',
      'max-w-sm text-secundario md:text-right',
      categoria.descripcion
    );
    encabezado.append(izquierda, descripcion);

    // --- Cuadrícula de tarjetas ---
    const lista = crearElemento('ul', 'cuadricula');
    lista.append(...proyectos.map(crearTarjeta));

    grupo.append(encabezado, lista);
    return grupo;
  });

  // Reemplazamos todo de una sola vez (más eficiente que ir agregando).
  contenedor.replaceChildren(...grupos);
}


// =========================================================================
// Mensajes
// =========================================================================

/**
 * Muestra el enlace de la vista actual en el aviso de enlace.
 * @param {HTMLElement} elemento - El <code id="enlace-vista">.
 * @param {string} enlace - Enlace completo de la vista.
 */
export function mostrarEnlaceDeVista(elemento, enlace) {
  elemento.textContent = enlace;
}


/**
 * Actualiza el texto de estado, que se anuncia a los lectores de pantalla.
 * @param {HTMLElement} elemento - Párrafo con aria-live.
 * @param {number} cantidad - Número de proyectos mostrados.
 * @param {string|null} nombreCategoria - Sector activo, o null si es "Todos".
 */
export function anunciarResultado(elemento, cantidad, nombreCategoria) {
  // Singular o plural según la cantidad.
  const palabra = cantidad === 1 ? 'proyecto' : 'proyectos';
  // Agregamos el sector solo si hay un filtro activo.
  const sufijo = nombreCategoria ? ` en ${nombreCategoria}` : '';
  elemento.textContent = `Mostrando ${cantidad} ${palabra}${sufijo}.`;
}


/**
 * Muestra un mensaje de error visible (y anunciado, por su role="alert").
 * @param {HTMLElement} elemento - Párrafo de error.
 * @param {string} mensaje - Texto a mostrar.
 */
export function mostrarError(elemento, mensaje) {
  elemento.textContent = mensaje;
  // Quitamos el atributo hidden para que se vea.
  elemento.hidden = false;
}
