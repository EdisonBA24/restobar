import { apiFetch } from "./api.js";
import { ComidaRapida } from "./models/comida_rapida.js";


/* =====================================================
   CONFIGURACION
===================================================== */

const LINEA_CODIGO = "COMIDAS_RAPIDAS";

const LINEA_NOMBRE = "Comidas rápidas";

const MAX_CANTIDAD_LINEA = 99;


/* =====================================================
   ESTADO DEL MODULO
===================================================== */

let dom = {};

let lineaCatalogo = null;

let articulosCatalogo = [];

let pedido = [];

let articuloActual = null;

let editandoId = null;

let tipoServicio = "LLEVAR";

let mesaSeleccionada = null;

let clienteSeleccionado = null;

let direccionSeleccionada = null;

const preciosCache = new Map();


/* =====================================================
   CACHE DOM
===================================================== */

function cacheDOM() {

    const ids = [

        "tipoServicio",

        "grupoMesa",

        "mesa",

        "cliente",

        "listaClientes",

        "grupoDireccion",

        "direccionEntrega",

        "infoDirecciones",

        "contenidoPedido",

        "panelMenus",

        "panelConstruir",

        "catalogoMenusGrid",

        "catalogoProductosGrid",

        "catalogoProductosSection",

        "btnAgregarAdicionRapida",

        "categoriasCatalogoMenu",

        "resumenCatalogoMenu",

        "tituloConstructor",

        "badgeConstructor",

        "descripcionConstructor",

        "txtObservaciones",

        "btnAgregar",

        "btnCancelar",

        "btnGuardar",

        "divPedido",

        "mensajeVacio",

        "lblTotal",

        "lblCantidadMenus",

        "lblCantidadAdiciones",

        "lblCantidadItems",

        "loading",

        "toastContainer",

        "lblTipoPedido",

        "lblEstadoPedido",

        "lblSubtotal",

        "modalClienteRapido",

        "btnGuardarClienteRapido",

        "btnCancelarClienteRapido",

        "btnCerrarModalClienteRapido",

        "nuevoNombre",

        "nuevoDocumento",

        "nuevoTelefono",

        "nuevoDireccion",

        "nuevoBarrio",

        "nuevoReferencia",

        "loadingOverlay"

    ];

    dom = Object.fromEntries(

        ids.map(id => [
            id,
            document.getElementById(id)
        ])

    );

}


/* =====================================================
   UTILIDADES
===================================================== */

function mostrarToast(
    mensaje,
    tipo = "success"
) {

    const contenedor =
        dom.toastContainer ||
        document.getElementById("toastContainer");

    if (!contenedor) {

        console.log(mensaje);

        return;

    }

    const toast = document.createElement("div");

    toast.className = `toast toast-${tipo}`;

    toast.textContent = String(mensaje || "");

    contenedor.appendChild(toast);

    window.setTimeout(
        () => toast.remove(),
        4000
    );

}


function mostrarError(error) {

    const mensaje = typeof error === "string"
        ? error
        : error?.message;

    mostrarToast(
        mensaje || "Ocurrió un error inesperado.",
        "error"
    );

}


function mostrarCargando(visible) {

    [
        dom.loading,
        dom.loadingOverlay

    ].filter(Boolean).forEach(elemento => {

        elemento.classList.toggle(
            "hidden",
            !visible
        );

    });

    if (dom.btnGuardar) {

        dom.btnGuardar.disabled = Boolean(visible);

    }

}


function formatearMoneda(valor) {

    return new Intl.NumberFormat(
        "es-CO",
        {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0
        }
    ).format(Number(valor || 0));

}


function escaparHTML(valor) {

    return String(valor ?? "").replace(
        /[&<>"']/g,
        caracter => ({

            "&": "&amp;",

            "<": "&lt;",

            ">": "&gt;",

            '"': "&quot;",

            "'": "&#039;"

        })[caracter]
    );

}


/* =====================================================
   PANELES Y CONSTRUCTOR
===================================================== */

function mostrarPanel(panelActivo) {

    const paneles = [

        dom.panelMenus,

        dom.panelConstruir

    ].filter(Boolean);

    paneles.forEach(panel => {

        const activo = panel === panelActivo;

        panel.classList.toggle(
            "active",
            activo
        );

        panel.classList.toggle(
            "hidden",
            !activo
        );

    });

    dom.contenidoPedido?.classList.remove("hidden");

}


function renderCabeceraConstructor() {

    if (!articuloActual)
        return;

    if (dom.tituloConstructor) {

        dom.tituloConstructor.textContent =
            articuloActual.nombre;

    }

    if (dom.badgeConstructor) {

        dom.badgeConstructor.textContent =

            articuloActual.tipoCatalogo === "PRODUCTO"

                ? "Producto individual"

                : articuloActual.tipoCatalogo === "COMBO"

                    ? "Combo del catálogo"

                    : "Menú del catálogo";

    }

    if (dom.descripcionConstructor) {

        dom.descripcionConstructor.textContent =

            articuloActual.tipoCatalogo === "PRODUCTO"

                ? "Artículo individual del catálogo comercial."

                : articuloActual.configuracionMenu?.instrucciones
                || "Seleccione los componentes según la configuración del menú.";

    }

}


function renderResumenActual() {

    if (!articuloActual)
        return;

    if (dom.lblTipoPedido) {

        dom.lblTipoPedido.textContent =
            articuloActual.nombre;

    }

    if (dom.lblEstadoPedido) {

        dom.lblEstadoPedido.textContent =

            articuloActual.tipoCatalogo === "PRODUCTO"

                ? "Producto individual"

                : articuloActual.tipoCatalogo === "COMBO"

                    ? "Combo del catálogo"

                    : "Menú del catálogo";

    }

    if (dom.lblSubtotal) {

        dom.lblSubtotal.textContent =
            formatearMoneda(
                articuloActual.calcularPrecio()
            );

    }

    if (!dom.resumenCatalogoMenu)
        return;

    dom.resumenCatalogoMenu.innerHTML = "";

    if (articuloActual.tipoCatalogo === "PRODUCTO") {

        const fila = document.createElement("div");

        fila.className = "builder-item";

        fila.textContent =
            "Producto individual del catálogo.";

        dom.resumenCatalogoMenu.appendChild(fila);

        return;

    }

    if (!articuloActual.componentesSeleccionados.length) {

        const fila = document.createElement("p");

        fila.textContent =
            "Todavía no hay componentes seleccionados.";

        dom.resumenCatalogoMenu.appendChild(fila);

        return;

    }

    articuloActual.componentesSeleccionados.forEach(
        componente => {

            const fila = document.createElement("div");

            fila.className = "builder-item";

            const categoria = document.createElement("span");

            categoria.textContent =
                `${componente.categoria_nombre}:`;

            const producto = document.createElement("strong");

            const cantidad = Number(
                componente.cantidad || 1
            );

            producto.textContent = cantidad > 1

                ? `${componente.producto_nombre} × ${cantidad}`

                : componente.producto_nombre;

            fila.append(
                categoria,
                producto
            );

            dom.resumenCatalogoMenu.appendChild(fila);

        }

    );

}


function resetEditor() {

    articuloActual = null;

    editandoId = null;

    if (dom.txtObservaciones) {

        dom.txtObservaciones.value = "";

    }

    if (dom.categoriasCatalogoMenu) {

        dom.categoriasCatalogoMenu.innerHTML = "";

    }

    if (dom.resumenCatalogoMenu) {

        dom.resumenCatalogoMenu.innerHTML = "";

    }

    if (dom.btnAgregar) {

        dom.btnAgregar.textContent =
            "➕ Agregar al pedido";

    }

    dom.btnCancelar?.classList.add("hidden");

    mostrarPanel(dom.panelMenus);

}


/* =====================================================
   CATALOGO COMERCIAL
===================================================== */

async function cargarCatalogo() {

    mostrarCargando(true);

    try {

        const respuestaLineas = await apiFetch(
            "/catalogo/lineas"
        );

        if (respuestaLineas?.status !== "success") {

            throw new Error(
                respuestaLineas?.message ||
                "No fue posible consultar las líneas comerciales."
            );

        }

        lineaCatalogo = (
            respuestaLineas.data || []
        ).find(linea =>

            String(linea.codigo || "")
                .trim()
                .toUpperCase() === LINEA_CODIGO
            &&
            Boolean(linea.activo)

        );

        if (!lineaCatalogo) {

            articulosCatalogo = [];

            renderCatalogo();

            throw new Error(
                "No existe una línea comercial activa con código COMIDAS RAPIDAS."
            );

        }

        const primera = await apiFetch(

            `/catalogo/items?linea_id=${lineaCatalogo.id}&page=1&page_size=100`

        );

        if (primera?.status !== "success") {

            throw new Error(
                primera?.message ||
                "No fue posible consultar los artículos de Comidas rápidas."
            );

        }

        const paginacion =
            primera.data?.pagination || {};

        const items = [
            ...(primera.data?.items || [])
        ];

        const totalPaginas = Math.max(
            1,
            Number(paginacion.total_pages || 1)
        );

        for (
            let pagina = 2;
            pagina <= totalPaginas;
            pagina++
        ) {

            const respuesta = await apiFetch(

                `/catalogo/items?linea_id=${lineaCatalogo.id}&page=${pagina}&page_size=100`

            );

            if (respuesta?.status === "success") {

                items.push(
                    ...(respuesta.data?.items || [])
                );

            }

        }

        articulosCatalogo = items.filter(item =>

            [
                "PRODUCTO",
                "MENU",
                "COMBO"

            ].includes(

                String(item.tipo_item || "")
                    .toUpperCase()

            )

        );

        await actualizarPreciosCatalogo();

    } catch (error) {

        console.error(
            "Error cargando catálogo de Comidas rápidas:",
            error
        );

        articulosCatalogo = [];

        renderCatalogo();

        mostrarError(error.message);

    } finally {

        mostrarCargando(false);

    }

}


async function resolverPrecio(
    itemId,
    forzar = false
) {

    const servicio = tipoServicio || "GENERAL";

    const clave = `${itemId}:${servicio}`;

    if (
        !forzar &&
        preciosCache.has(clave)
    ) {

        return preciosCache.get(clave);

    }

    try {

        const respuesta = await apiFetch(

            `/catalogo/items/${itemId}/precio?tipo_servicio=${encodeURIComponent(servicio)}`

        );

        const precio = respuesta?.status === "success"

            ? Number(respuesta.data?.precio)

            : NaN;

        const resultado = Number.isFinite(precio)
            ? precio
            : null;

        preciosCache.set(
            clave,
            resultado
        );

        return resultado;

    } catch (error) {

        preciosCache.set(
            clave,
            null
        );

        return null;

    }

}


async function actualizarPreciosCatalogo() {

    if (!articulosCatalogo.length) {

        renderCatalogo();

        return;

    }

    await Promise.all(

        articulosCatalogo.map(async articulo => {

            articulo.precioActual =
                await resolverPrecio(articulo.id);

        })

    );

    pedido.forEach(item => {

        const articulo = articulosCatalogo.find(
            registro =>
                Number(registro.id) ===
                Number(item.catalogoItemId)
        );

        if (
            articulo?.precioActual !== null &&
            articulo?.precioActual !== undefined
        ) {

            item.precioBase = Number(
                articulo.precioActual
            );

            item.calcularPrecio();

        }

    });

    if (articuloActual) {

        const articulo = articulosCatalogo.find(
            registro =>
                Number(registro.id) ===
                Number(articuloActual.catalogoItemId)
        );

        if (
            articulo?.precioActual !== null &&
            articulo?.precioActual !== undefined
        ) {

            articuloActual.precioBase = Number(
                articulo.precioActual
            );

            articuloActual.calcularPrecio();

        }

    }

    renderCatalogo();

    renderPedido();

    renderResumenActual();

}


// =====================================================
// CREAR TARJETA DE ARTICULO DEL CATALOGO
// =====================================================

function crearTarjetaCatalogo(articulo) {

    const tarjeta = document.createElement("article");

    tarjeta.className = "almuerzo-catalogo-card";

    // =============================================
    // IMAGEN
    // =============================================

    const media = document.createElement("div");

    media.className = "almuerzo-catalogo-image";

    const url = String(
        articulo.imagen_url || ""
    ).trim();

    if (/^https?:\/\//i.test(url)) {

        const imagen = document.createElement("img");

        imagen.src = url;

        imagen.alt = articulo.nombre || "Artículo de comida rápida";

        imagen.loading = "lazy";

        imagen.addEventListener(
            "error",
            () => {

                imagen.remove();

                const placeholder =
                    document.createElement("div");

                placeholder.className =
                    "almuerzo-catalogo-placeholder";

                placeholder.textContent = "🍔";

                media.appendChild(placeholder);

            },
            { once: true }
        );

        media.appendChild(imagen);

    } else {

        const placeholder =
            document.createElement("div");

        placeholder.className =
            "almuerzo-catalogo-placeholder";

        placeholder.textContent = "🍔";

        media.appendChild(placeholder);

    }

    // =============================================
    // TIPO
    // =============================================

    const tipo = document.createElement("span");

    tipo.className = "almuerzo-catalogo-badge";

    tipo.textContent = articulo.tipo_item;

    media.appendChild(tipo);

    // =============================================
    // CONTENIDO
    // =============================================

    const contenido = document.createElement("div");

    contenido.className =
        "almuerzo-catalogo-content";

    const titulo = document.createElement("h3");

    titulo.textContent =
        articulo.nombre || "Artículo de comida rápida";

    const codigo = document.createElement("small");

    codigo.textContent = articulo.codigo || "";

    const descripcion = document.createElement("p");

    descripcion.className =
        "almuerzo-catalogo-description";

    descripcion.textContent =
        articulo.descripcion ||
        "Disponible en el catálogo comercial.";

    // =============================================
    // PRECIO Y CATEGORIA
    // =============================================

    const meta = document.createElement("div");

    meta.className = "almuerzo-catalogo-meta";

    const categoria = document.createElement("span");

    categoria.textContent =
        articulo.categoria_nombre || "Comidas rápidas";

    const precio = document.createElement("strong");

    const disponible =
        articulo.precioActual !== null &&
        articulo.precioActual !== undefined;

    precio.textContent = disponible

        ? formatearMoneda(articulo.precioActual)

        : "Sin precio";

    meta.append(
        categoria,
        precio
    );

    // =============================================
    // BOTON
    // =============================================

    const boton = document.createElement("button");

    boton.type = "button";

    boton.className =
        "almuerzo-catalogo-button";

    boton.disabled = !disponible;

    const esProducto =
        String(articulo.tipo_item).toUpperCase() === "PRODUCTO";

    boton.textContent = !disponible

        ? "Precio no configurado"

        : esProducto

            ? "➕ Agregar producto"

            : "Seleccionar menú";

    boton.addEventListener("click", () => {

        if (esProducto) {

            agregarProducto(articulo);

        } else {

            abrirConstructor(articulo);

        }

    });

    contenido.append(
        titulo,
        codigo,
        descripcion,
        meta,
        boton
    );

    tarjeta.append(
        media,
        contenido
    );

    return tarjeta;

}


// =====================================================
// RENDERIZAR MENUS Y PRODUCTOS ADICIONALES
// =====================================================

function renderCatalogo() {

    const menus = articulosCatalogo.filter(
        articulo => {

            const tipo = String(
                articulo.tipo_item || ""
            ).toUpperCase();

            return tipo === "MENU" || tipo === "COMBO";

        }
    );

    const productos = articulosCatalogo.filter(
        articulo =>

            String(
                articulo.tipo_item || ""
            ).toUpperCase() === "PRODUCTO"

    );

    // =============================================
    // RENDERIZAR MENUS Y COMBOS
    // =============================================

    renderizarGrupoCatalogo(
        dom.catalogoMenusGrid,
        menus,
        "No hay menús o combos activos configurados."
    );

    // =============================================
    // RENDERIZAR ADICIONES
    // =============================================

    renderizarGrupoCatalogo(
        dom.catalogoProductosGrid,
        productos,
        "No hay productos individuales configurados para Comidas rápidas."
    );

    // Mostrar la sección de adicionales aunque esté vacía.
    // Esto permite que el usuario conozca su disponibilidad.

    dom.catalogoProductosSection?.classList.remove("hidden");

}


// =====================================================
// RENDERIZAR GRUPO DE ARTICULOS
// =====================================================

function renderizarGrupoCatalogo(
    contenedor,
    articulos,
    mensajeVacio
) {

    if (!contenedor)
        return;

    contenedor.innerHTML = "";

    if (!articulos.length) {

        const vacio = document.createElement("div");

        vacio.className = "almuerzo-catalogo-vacio";

        vacio.textContent = mensajeVacio;

        contenedor.appendChild(vacio);

        return;

    }

    articulos.forEach(articulo => {

        contenedor.appendChild(
            crearTarjetaCatalogo(articulo)
        );

    });

}


/* =====================================================
   COMPONENTES DE MENU
===================================================== */

function componenteDesdeProducto(
    categoria,
    producto
) {

    const adicional = Number(
        producto.precio_adicional || 0
    );

    return {

        menu_categoria_id: Number(
            categoria.id
        ),

        categoria_codigo:
            categoria.codigo || null,

        categoria_nombre:
            categoria.nombre,

        producto_id: Number(
            producto.producto_id
        ),

        producto_nombre:
            producto.producto_nombre,

        cantidad: 1,

        precio_adicional_unitario:
            adicional,

        subtotal_adicional:
            adicional,

        predeterminado:
            Boolean(producto.predeterminado),

        orden_categoria:
            Number(categoria.orden || 0),

        orden_producto:
            Number(producto.orden || 0)

    };

}


function componentesPredeterminados(categorias) {

    const seleccionados = [];

    (categorias || []).forEach(categoria => {

        (categoria.productos || [])

            .filter(producto =>
                Boolean(producto.predeterminado)
            )

            .forEach(producto => {

                seleccionados.push(

                    componenteDesdeProducto(
                        categoria,
                        producto
                    )

                );

            });

    });

    return seleccionados;

}


/* =====================================================
   PRODUCTOS INDIVIDUALES
===================================================== */

async function agregarProducto(articulo) {

    try {

        mostrarCargando(true);

        const precio = await resolverPrecio(
            articulo.id,
            true
        );

        if (precio === null) {

            throw new Error(
                `El producto ${articulo.nombre} no tiene precio para ${tipoServicio}.`
            );

        }

        const nuevo = new ComidaRapida({

            catalogoItemId: Number(
                articulo.id
            ),

            codigoCatalogo:
                articulo.codigo,

            lineaCodigo:
                LINEA_CODIGO,

            tipoCatalogo:
                "PRODUCTO",

            nombre:
                articulo.nombre,

            imagenUrl:
                articulo.imagen_url,

            precioBase:
                precio,

            precio:
                precio,

            cantidad:
                1

        });

        agregarOActualizarLinea(nuevo);

        renderPedido();

        mostrarToast(
            `${articulo.nombre} agregado al pedido.`
        );

    } catch (error) {

        console.error(error);

        mostrarError(error.message);

    } finally {

        mostrarCargando(false);

    }

}


/* =====================================================
   ABRIR MENU O COMBO
===================================================== */

async function abrirConstructor(articulo) {

    try {

        mostrarCargando(true);

        const precio = await resolverPrecio(
            articulo.id,
            true
        );

        if (precio === null) {

            throw new Error(
                "El artículo no tiene un precio activo para esta modalidad."
            );

        }

        const respuesta = await apiFetch(

            `/catalogo/items/${articulo.id}/configuracion-menu`

        );

        if (respuesta?.status !== "success") {

            throw new Error(
                respuesta?.message ||
                "No fue posible cargar la composición."
            );

        }

        const configuracion = respuesta.data;

        if (!configuracion?.categorias?.length) {

            throw new Error(
                "Este menú o combo no tiene categorías configuradas."
            );

        }

        if (
            configuracion.configuracion?.activo === false
        ) {

            throw new Error(
                "La configuración del menú está inactiva."
            );

        }

        articuloActual = new ComidaRapida({

            catalogoItemId: Number(
                articulo.id
            ),

            codigoCatalogo:
                articulo.codigo,

            lineaCodigo:
                LINEA_CODIGO,

            tipoCatalogo:
                String(articulo.tipo_item).toUpperCase(),

            nombre:
                articulo.nombre,

            imagenUrl:
                articulo.imagen_url,

            precioBase:
                precio,

            precio:
                precio,

            configuracionMenu:
                configuracion.configuracion || {},

            categoriasMenu:
                configuracion.categorias || [],

            componentesSeleccionados:
                componentesPredeterminados(
                    configuracion.categorias || []
                )

        });

        editandoId = null;

        if (dom.txtObservaciones) {

            dom.txtObservaciones.value = "";

        }

        renderConstructor();

        mostrarPanel(dom.panelConstruir);

        desplazarAConstructor();

    } catch (error) {

        console.error(
            "Error abriendo composición de Comidas rápidas:",
            error
        );

        mostrarError(error.message);

    } finally {

        mostrarCargando(false);

    }

}


/* =====================================================
   RENDER CONSTRUCTOR
===================================================== */

function renderConstructor() {

    if (!articuloActual)
        return;

    renderCabeceraConstructor();

    renderResumenActual();

    renderCategorias();

    if (dom.txtObservaciones) {

        dom.txtObservaciones.value =
            articuloActual.observaciones || "";

    }

    if (dom.btnAgregar) {

        dom.btnAgregar.textContent = editandoId

            ? "💾 Actualizar artículo"

            : "➕ Agregar al pedido";

    }

    dom.btnCancelar?.classList.toggle(
        "hidden",
        !editandoId
    );

}


/* =====================================================
   CATEGORIAS DINAMICAS
===================================================== */

function renderCategorias() {

    const contenedor =
        dom.categoriasCatalogoMenu;

    if (!contenedor || !articuloActual)
        return;

    contenedor.innerHTML = "";

    if (
        articuloActual.tipoCatalogo === "PRODUCTO"
    ) {

        contenedor.textContent =
            "Producto individual del catálogo; no requiere composición.";

        return;

    }

    const categorias =
        articuloActual.categoriasMenu || [];

    categorias.forEach(categoria => {

        const seccion = document.createElement("section");

        seccion.className = "catalogo-categoria";

        const titulo = document.createElement("h3");

        titulo.textContent =
            categoria.nombre;

        const minimo = categoria.obligatorio

            ? Math.max(
                1,
                Number(categoria.min_selecciones || 0)
            )

            : 0;

        const maximo = Number(
            categoria.max_selecciones || 0
        );

        const regla = document.createElement("p");

        regla.className =
            "catalogo-categoria-regla";

        regla.textContent = categoria.obligatorio

            ? `Obligatoria: mínimo ${minimo}${maximo > 0 ? `, máximo ${maximo}` : ""}.`

            : `Opcional${maximo > 0 ? `: máximo ${maximo}` : "; puede omitirla"}.`;

        seccion.append(
            titulo,
            regla
        );

        if (categoria.descripcion) {

            const desc = document.createElement("p");

            desc.className =
                "catalogo-categoria-descripcion";

            desc.textContent =
                categoria.descripcion;

            seccion.appendChild(desc);

        }

        const productos =
            categoria.productos || [];

        const seleccionados =
            articuloActual.componentesSeleccionados.filter(
                componente =>
                    Number(componente.menu_categoria_id) ===
                    Number(categoria.id)
            );

        if (!productos.length) {

            const sinProductos =
                document.createElement("p");

            sinProductos.textContent =
                "No hay productos activos asociados a esta categoría.";

            seccion.appendChild(sinProductos);

            contenedor.appendChild(seccion);

            return;

        }

        const lista = document.createElement("div");

        lista.className = "catalogo-opciones";

        productos.forEach(producto => {

            lista.appendChild(

                crearFilaStepper(
                    categoria,
                    producto,
                    seleccionados
                )

            );

        });

        seccion.appendChild(lista);

        if (
            articuloActual.configuracionMenu
                ?.permite_personalizar === false
        ) {

            const aviso = document.createElement("small");

            aviso.className =
                "catalogo-categoria-regla";

            aviso.textContent =
                "Se utilizarán únicamente los componentes predeterminados.";

            seccion.appendChild(aviso);

        }

        contenedor.appendChild(seccion);

        actualizarEstadoStepper(categoria);

    });

}


/* =====================================================
   FILA DE PRODUCTO CON BOTONES + / -
===================================================== */

function crearFilaStepper(
    categoria,
    producto,
    seleccionados
) {

    const fila = document.createElement("div");

    fila.className =
        "catalogo-opcion catalogo-opcion--stepper";

    const nombre = document.createElement("span");

    nombre.className =
        "catalogo-opcion-nombre";

    nombre.textContent =
        producto.producto_nombre;

    const cantidad = seleccionados.reduce(
        (total, componente) =>

            Number(componente.producto_id) ===
                Number(producto.producto_id)

                ? total + Number(componente.cantidad || 1)

                : total,

        0
    );

    const stepper = document.createElement("div");

    stepper.className = "catalogo-stepper";

    const menos = document.createElement("button");

    menos.type = "button";

    menos.className =
        "catalogo-stepper-btn catalogo-stepper-minus";

    menos.dataset.action = "decrement";

    menos.dataset.categoriaId =
        categoria.id;

    menos.dataset.productoId =
        producto.producto_id;

    menos.textContent = "−";

    menos.setAttribute(
        "aria-label",
        `Disminuir ${producto.producto_nombre}`
    );

    const contador = document.createElement("span");

    contador.className =
        "catalogo-stepper-value";

    contador.dataset.categoriaId =
        categoria.id;

    contador.dataset.productoId =
        producto.producto_id;

    contador.dataset.cantidad =
        cantidad;

    contador.textContent =
        cantidad;

    contador.setAttribute(
        "aria-live",
        "polite"
    );

    const mas = document.createElement("button");

    mas.type = "button";

    mas.className =
        "catalogo-stepper-btn catalogo-stepper-plus";

    mas.dataset.action = "increment";

    mas.dataset.categoriaId =
        categoria.id;

    mas.dataset.productoId =
        producto.producto_id;

    mas.textContent = "+";

    mas.setAttribute(
        "aria-label",
        `Aumentar ${producto.producto_nombre}`
    );

    stepper.append(
        menos,
        contador,
        mas
    );

    fila.append(
        nombre,
        stepper
    );

    const adicional = Number(
        producto.precio_adicional || 0
    );

    if (adicional > 0) {

        const precio = document.createElement("small");

        precio.textContent =
            `+ ${formatearMoneda(adicional)} por unidad`;

        fila.appendChild(precio);

    }

    return fila;

}


/* =====================================================
   CONTROLES Y VALIDACION DE CANTIDADES
===================================================== */

function totalCategoria(categoriaId) {

    const contadores =
        dom.categoriasCatalogoMenu.querySelectorAll(

            `.catalogo-stepper-value[data-categoria-id="${Number(categoriaId)}"]`

        );

    return Array.from(contadores).reduce(

        (total, contador) =>

            total + Math.max(
                0,
                Number(contador.dataset.cantidad || 0)
            ),

        0

    );

}


function actualizarEstadoStepper(categoria) {

    if (!dom.categoriasCatalogoMenu)
        return;

    const maximo = Number(
        categoria.max_selecciones || 0
    );

    const permiteRepetidos = Boolean(
        categoria.permitir_repetidos
    );

    const permitePersonalizar =
        articuloActual?.configuracionMenu
            ?.permite_personalizar !== false;

    const total = totalCategoria(
        categoria.id
    );

    const contadores =
        dom.categoriasCatalogoMenu.querySelectorAll(

            `.catalogo-stepper-value[data-categoria-id="${Number(categoria.id)}"]`

        );

    contadores.forEach(contador => {

        const cantidad = Number(
            contador.dataset.cantidad || 0
        );

        const stepper = contador.closest(
            ".catalogo-stepper"
        );

        const menos = stepper?.querySelector(
            ".catalogo-stepper-minus"
        );

        const mas = stepper?.querySelector(
            ".catalogo-stepper-plus"
        );

        if (menos) {

            menos.disabled =
                !permitePersonalizar ||
                cantidad <= 0;

        }

        if (mas) {

            mas.disabled =
                !permitePersonalizar ||

                (
                    maximo > 0 &&
                    total >= maximo
                ) ||

                (
                    !permiteRepetidos &&
                    cantidad >= 1
                );

        }

    });

}


function manejarClickCategorias(event) {

    const boton = event.target.closest(
        ".catalogo-stepper-btn"
    );

    if (
        !boton ||
        !dom.categoriasCatalogoMenu?.contains(boton) ||
        boton.disabled
    ) {

        return;

    }

    const categoriaId = Number(
        boton.dataset.categoriaId
    );

    const productoId = Number(
        boton.dataset.productoId
    );

    const categoria =
        articuloActual?.categoriasMenu.find(
            item => Number(item.id) === categoriaId
        );

    if (!categoria)
        return;

    const contador =
        dom.categoriasCatalogoMenu.querySelector(

            `.catalogo-stepper-value[data-categoria-id="${categoriaId}"][data-producto-id="${productoId}"]`

        );

    const producto = categoria.productos.find(
        item =>
            Number(item.producto_id) === productoId
    );

    if (!contador || !producto)
        return;

    let cantidad = Number(
        contador.dataset.cantidad || 0
    );

    if (boton.dataset.action === "increment") {

        const maximo = Number(
            categoria.max_selecciones || 0
        );

        if (
            maximo > 0 &&
            totalCategoria(categoriaId) >= maximo
        ) {

            mostrarToast(
                `La categoría ${categoria.nombre} permite máximo ${maximo} selección(es).`,
                "warning"
            );

            return;

        }

        if (
            !categoria.permitir_repetidos &&
            cantidad >= 1
        ) {

            mostrarToast(
                `No se permite repetir ${producto.producto_nombre}.`,
                "warning"
            );

            return;

        }

        cantidad += 1;

    }

    else if (boton.dataset.action === "decrement") {

        cantidad = Math.max(
            0,
            cantidad - 1
        );

    }

    else {

        return;

    }

    contador.dataset.cantidad = cantidad;

    contador.textContent = cantidad;

    actualizarEstadoStepper(categoria);

    actualizarComponentesSeleccionados();

}


/* =====================================================
   ACTUALIZAR COMPONENTES SELECCIONADOS
===================================================== */

function actualizarComponentesSeleccionados() {

    if (
        !articuloActual ||
        articuloActual.tipoCatalogo === "PRODUCTO"
    ) {

        return;

    }

    const seleccionados = [];

    articuloActual.categoriasMenu.forEach(categoria => {

        const contadores =
            dom.categoriasCatalogoMenu.querySelectorAll(

                `.catalogo-stepper-value[data-categoria-id="${Number(categoria.id)}"]`

            );

        contadores.forEach(contador => {

            const cantidad = Math.max(

                0,

                Number.parseInt(
                    contador.dataset.cantidad || "0",
                    10
                ) || 0

            );

            if (!cantidad)
                return;

            const producto = categoria.productos.find(
                item =>
                    Number(item.producto_id) ===
                    Number(contador.dataset.productoId)
            );

            if (!producto)
                return;

            const componente = componenteDesdeProducto(
                categoria,
                producto
            );

            componente.cantidad = cantidad;

            componente.subtotal_adicional = Number(

                (
                    Number(
                        componente.precio_adicional_unitario || 0
                    ) * cantidad
                ).toFixed(2)

            );

            seleccionados.push(componente);

        });

    });

    articuloActual.componentesSeleccionados =
        seleccionados;

    articuloActual.calcularPrecio();

    renderResumenActual();

}


/* =====================================================
   VALIDAR ARTICULO ACTUAL
===================================================== */

function validarArticuloActual() {

    if (!articuloActual) {

        return [
            "Seleccione un artículo del catálogo."
        ];

    }

    if (
        articuloActual.tipoCatalogo === "PRODUCTO"
    ) {

        return [];

    }

    const errores = [];

    const componentes =
        articuloActual.componentesSeleccionados || [];

    articuloActual.categoriasMenu.forEach(categoria => {

        const cantidad = componentes

            .filter(componente =>
                Number(componente.menu_categoria_id) ===
                Number(categoria.id)
            )

            .reduce(
                (total, componente) =>
                    total + Number(componente.cantidad || 1),
                0
            );

        const minimo = categoria.obligatorio

            ? Math.max(
                1,
                Number(categoria.min_selecciones || 0)
            )

            : 0;

        const maximo = Number(
            categoria.max_selecciones || 0
        );

        if (cantidad < minimo) {

            errores.push(
                `${categoria.nombre}: mínimo ${minimo} selección(es)`
            );

        }

        if (
            maximo > 0 &&
            cantidad > maximo
        ) {

            errores.push(
                `${categoria.nombre}: máximo ${maximo} selección(es)`
            );

        }

        if (!categoria.permitir_repetidos) {

            const repetidos = componentes.filter(
                componente =>

                    Number(componente.menu_categoria_id) ===
                    Number(categoria.id)
                    &&
                    Number(componente.cantidad || 1) > 1

            );

            if (repetidos.length) {

                errores.push(
                    `${categoria.nombre}: no permite repetir productos.`
                );

            }

        }

    });

    if (!componentes.length) {

        errores.push(
            "Seleccione al menos un componente para el menú o combo."
        );

    }

    return errores;

}


/* =====================================================
   IDENTIFICAR ARTICULOS IGUALES
===================================================== */

function firmaArticulo(item) {

    const componentes = (
        item.componentesSeleccionados || []
    ).map(componente => ({

        categoria: Number(
            componente.menu_categoria_id
        ),

        producto: Number(
            componente.producto_id
        ),

        cantidad: Number(
            componente.cantidad || 1
        )

    })).sort((a, b) =>

        a.categoria - b.categoria ||
        a.producto - b.producto

    );

    return JSON.stringify({

        catalogoItemId: Number(
            item.catalogoItemId
        ),

        precio: Number(
            item.precio || 0
        ).toFixed(2),

        observaciones: String(
            item.observaciones || ""
        ).trim(),

        componentes

    });

}


function agregarOActualizarLinea(item) {

    if (editandoId) {

        const indice = pedido.findIndex(
            registro => registro.id === editandoId
        );

        if (indice >= 0) {

            pedido[indice] = item;

        }

        editandoId = null;

        return;

    }

    const firma = firmaArticulo(item);

    const existente = pedido.find(
        registro =>
            firmaArticulo(registro) === firma
    );

    if (existente) {

        const nuevaCantidad =
            Number(existente.cantidad || 1) +
            Number(item.cantidad || 1);

        if (nuevaCantidad > MAX_CANTIDAD_LINEA) {

            throw new Error(
                `La cantidad máxima por línea es ${MAX_CANTIDAD_LINEA}.`
            );

        }

        existente.cantidad = nuevaCantidad;

    } else {

        pedido.push(item);

    }

}


/* =====================================================
   AGREGAR ARTICULO AL PEDIDO
===================================================== */

function agregarArticuloActual() {

    if (!articuloActual)
        return;

    const errores = validarArticuloActual();

    if (errores.length) {

        mostrarError(
            `No se puede agregar el artículo. ${errores.join("; ")}`
        );

        return;

    }

    const item = articuloActual.duplicar();

    item.observaciones =
        dom.txtObservaciones?.value.trim() || "";

    item.calcularPrecio();

    try {

        agregarOActualizarLinea(item);

    } catch (error) {

        mostrarError(error.message);

        return;

    }

    resetEditor();

    renderPedido();

    mostrarToast(
        "Artículo agregado al pedido."
    );

}


function cancelarEdicion() {

    resetEditor();

}


/* =====================================================
   DESPLAZAMIENTO AL CONSTRUCTOR
===================================================== */

function desplazarAConstructor() {

    requestAnimationFrame(() => {

        const destino =

            dom.categoriasCatalogoMenu
                ?.querySelector(".catalogo-categoria")

            || dom.panelConstruir;

        if (!destino)
            return;

        const top =
            destino.getBoundingClientRect().top +
            window.scrollY -
            100;

        window.scrollTo({

            top: Math.max(0, top),

            behavior: "smooth"

        });

    });

}


/* =====================================================
   EDITAR / DUPLICAR / ELIMINAR
===================================================== */

function editarArticulo(id) {

    const existente = pedido.find(
        item => item.id === id
    );

    if (!existente)
        return;

    // Los productos individuales se ajustan
    // mediante los botones de cantidad de su tarjeta.
    if (
        existente.tipoCatalogo === "PRODUCTO"
    ) {

        mostrarToast(
            "La cantidad del producto se modifica con los botones + / − de su tarjeta.",
            "info"
        );

        return;

    }

    articuloActual = existente.duplicar();

    editandoId = id;

    renderConstructor();

    mostrarPanel(dom.panelConstruir);

    desplazarAConstructor();

}


function duplicarArticulo(id) {

    const existente = pedido.find(
        item => item.id === id
    );

    if (!existente)
        return;

    const copia = existente.duplicar();

    copia.cantidad = 1;

    try {

        agregarOActualizarLinea(copia);

    } catch (error) {

        mostrarError(error.message);

        return;

    }

    renderPedido();

    mostrarToast(
        "Artículo duplicado."
    );

}


function eliminarArticulo(id) {

    if (
        !window.confirm(
            "¿Desea eliminar este artículo del pedido?"
        )
    ) {

        return;

    }

    pedido = pedido.filter(
        item => item.id !== id
    );

    renderPedido();

}


/* =====================================================
   CANTIDADES EN EL PEDIDO
===================================================== */

function manejarCantidadPedido(event) {

    const boton = event.target.closest(
        "[data-qty-action]"
    );

    if (
        !boton ||
        !dom.divPedido?.contains(boton)
    ) {

        return;

    }

    const item = pedido.find(
        registro =>
            registro.id === boton.dataset.itemId
    );

    if (!item)
        return;

    let cantidad = Number(
        item.cantidad || 1
    );

    if (
        boton.dataset.qtyAction === "increment"
    ) {

        cantidad += 1;

    }

    else if (
        boton.dataset.qtyAction === "decrement"
    ) {

        cantidad -= 1;

    }

    else {

        return;

    }

    if (cantidad < 1) {

        mostrarToast(
            "La cantidad mínima es 1. Para quitar el artículo utilice Eliminar.",
            "warning"
        );

        return;

    }

    if (cantidad > MAX_CANTIDAD_LINEA) {

        mostrarToast(
            `La cantidad máxima por línea es ${MAX_CANTIDAD_LINEA}.`,
            "warning"
        );

        return;

    }

    item.cantidad = cantidad;

    renderPedido();

}


/* =====================================================
   RENDERIZAR PEDIDO
===================================================== */

function renderPedido() {

    if (!dom.divPedido)
        return;

    dom.divPedido.innerHTML = "";

    dom.btnAgregarAdicionRapida?.classList.toggle(
        "hidden",
        pedido.length === 0
    );

    if (!pedido.length) {

        dom.mensajeVacio?.classList.remove("hidden");

    } else {

        dom.mensajeVacio?.classList.add("hidden");

    }

    pedido.forEach((item, indice) => {

        dom.divPedido.appendChild(

            crearTarjetaPedido(
                item,
                indice + 1
            )

        );

    });

    actualizarResumenPedido();

}


function crearTarjetaPedido(
    item,
    numero
) {

    const envoltura = document.createElement("div");

    envoltura.className = "pedido-item";

    const subtotal = item.subtotal();

    const componentesHTML =
        item.tipoCatalogo === "PRODUCTO"

            ? `
                <div class="pedido-componente">
                    <label>Tipo</label>
                    <span>Producto individual</span>
                </div>
            `

            : (item.componentesSeleccionados || [])
                .map(componente => `

                    <div class="pedido-componente">

                        <label>
                            ${escaparHTML(componente.categoria_nombre)}
                        </label>

                        <span>
                            ${escaparHTML(componente.producto_nombre)}
                            ${Number(componente.cantidad || 1) > 1
                        ? ` × ${Number(componente.cantidad)}`
                        : ""
                    }
                        </span>

                    </div>

                `)
                .join("");

    envoltura.innerHTML = `

        <div class="pedido-card">

            <div class="pedido-card-header">

                <div>

                    <div class="pedido-titulo">
                        ${escaparHTML(item.nombre)}
                    </div>

                    <div class="pedido-subtitulo">
                        Artículo #${numero} · ${escaparHTML(item.tipoCatalogo)}
                    </div>

                </div>

                <div class="pedido-precio">

                    ${formatearMoneda(subtotal)}

                    <small>
                        ${Number(item.cantidad)} × ${formatearMoneda(item.precio)}
                    </small>

                </div>

            </div>

            <div class="pedido-menu-quantity">

                <span>Unidades</span>

                <div class="pedido-menu-stepper">

                    <button
                        type="button"
                        class="pedido-menu-qty-btn"
                        data-qty-action="decrement"
                        data-item-id="${escaparHTML(item.id)}"
                        aria-label="Disminuir">

                        −

                    </button>

                    <strong>
                        ${Number(item.cantidad)}
                    </strong>

                    <button
                        type="button"
                        class="pedido-menu-qty-btn"
                        data-qty-action="increment"
                        data-item-id="${escaparHTML(item.id)}"
                        aria-label="Aumentar">

                        +

                    </button>

                </div>

            </div>

            <div class="pedido-componentes">
                ${componentesHTML}
            </div>

            ${item.observaciones ? `

                <div class="pedido-observaciones">

                    <strong>Observaciones</strong>

                    <p>${escaparHTML(item.observaciones)}</p>

                </div>

            ` : ""}

            <div class="pedido-footer">

                ${item.tipoCatalogo !== "PRODUCTO"

            ? `

                        <button
                            type="button"
                            class="btn btn-primary"
                            data-action="edit"
                            data-item-id="${escaparHTML(item.id)}">

                            ✏ Editar

                        </button>

                    `

            : ""

        }

                <button
                    type="button"
                    class="btn btn-secondary"
                    data-action="duplicate"
                    data-item-id="${escaparHTML(item.id)}">

                    Duplicar

                </button>

                <button
                    type="button"
                    class="btn btn-danger"
                    data-action="delete"
                    data-item-id="${escaparHTML(item.id)}">

                    Eliminar

                </button>

            </div>

        </div>

    `;

    return envoltura;

}


/* =====================================================
   RESUMEN DEL PEDIDO
===================================================== */

function actualizarResumenPedido() {

    const total = pedido.reduce(

        (suma, item) =>
            suma + item.subtotal(),

        0

    );

    const unidades = pedido.reduce(

        (suma, item) =>
            suma + Number(item.cantidad || 1),

        0

    );

    const menus = pedido.reduce(

        (suma, item) =>

            suma +

            (
                item.tipoCatalogo === "MENU" ||
                    item.tipoCatalogo === "COMBO"

                    ? Number(item.cantidad || 1)

                    : 0
            ),

        0

    );

    const productos = pedido.reduce(

        (suma, item) =>

            suma +

            (
                item.tipoCatalogo === "PRODUCTO"

                    ? Number(item.cantidad || 1)

                    : 0
            ),

        0

    );

    if (dom.lblTotal) {

        dom.lblTotal.textContent =
            formatearMoneda(total);

    }

    if (dom.lblCantidadMenus) {

        dom.lblCantidadMenus.textContent =
            menus;

    }

    if (dom.lblCantidadAdiciones) {

        dom.lblCantidadAdiciones.textContent =
            productos;

    }

    if (dom.lblCantidadItems) {

        dom.lblCantidadItems.textContent =
            unidades;

    }

}


/* =====================================================
   VALIDAR PEDIDO
===================================================== */

function validarPedidoCompleto() {

    if (!pedido.length) {

        return "Debe agregar al menos un artículo de Comidas rápidas.";

    }

    if (!tipoServicio) {

        return "Seleccione el tipo de servicio.";

    }

    if (
        tipoServicio === "MESA" &&
        !mesaSeleccionada
    ) {

        return "Debe indicar la mesa.";

    }

    if (
        tipoServicio === "DOMICILIO" &&
        !clienteSeleccionado
    ) {

        return "Para un domicilio debe seleccionar un cliente.";

    }

    return null;

}


/* =====================================================
   CONSTRUIR DATOS DEL PEDIDO
===================================================== */

function construirDetallesPedido() {

    return pedido.map(item => ({

        tipo_item:
            item.tipoCatalogo,

        catalogo_item_id:
            Number(item.catalogoItemId),

        cantidad:
            Number(item.cantidad || 1),

        precio:
            Number(item.precio || 0),

        observaciones:
            item.observaciones || "",

        componentes: (

            item.componentesSeleccionados || []

        ).map(componente => ({

            menu_categoria_id:
                Number(componente.menu_categoria_id),

            producto_id:
                Number(componente.producto_id),

            cantidad:
                Number(componente.cantidad || 1)

        }))

    }));

}


function construirPedido() {

    return {

        mesa: mesaSeleccionada,

        tipo: tipoServicio,

        cliente:
            dom.cliente?.value.trim() || "",

        cliente_id:
            clienteSeleccionado,

        direccion_id:
            direccionSeleccionada,

        estado: "PENDIENTE",

        categoria: LINEA_CODIGO,

        detalles: construirDetallesPedido()

    };

}


/* =====================================================
   GUARDAR PEDIDO
===================================================== */

async function guardarPedido() {

    const error = validarPedidoCompleto();

    if (error) {

        mostrarError(error);

        return;

    }

    mostrarCargando(true);

    try {

        const respuesta = await apiFetch(

            "/pedidos",

            "POST",

            construirPedido()

        );

        if (respuesta?.status !== "success") {

            throw new Error(
                respuesta?.message ||
                "No fue posible registrar el pedido."
            );

        }

        mostrarToast(

            `Pedido de Comidas rápidas registrado. Total: ${formatearMoneda(respuesta.data?.total || 0)
            }.`

        );

        limpiarDespuesGuardar();

    } catch (error) {

        console.error(
            "Error guardando pedido de Comidas rápidas:",
            error
        );

        mostrarError(error.message);

    } finally {

        mostrarCargando(false);

    }

}


/* =====================================================
   LIMPIAR DESPUES DE GUARDAR
===================================================== */

function limpiarDespuesGuardar() {

    pedido = [];

    resetEditor();

    if (dom.cliente) {

        dom.cliente.value = "";

    }

    clienteSeleccionado = null;

    mesaSeleccionada = null;

    if (dom.mesa) {

        dom.mesa.value = "";

    }

    if (dom.tipoServicio) {

        dom.tipoServicio.value = "LLEVAR";

    }

    tipoServicio = "LLEVAR";

    dom.grupoMesa?.classList.add("hidden");

    dom.grupoDireccion?.classList.add("hidden");

    limpiarDirecciones();

    renderPedido();

}


/* =====================================================
   CLIENTES
===================================================== */

function abrirModalClienteRapido() {

    if (!dom.modalClienteRapido)
        return;

    [

        "nuevoNombre",
        "nuevoDocumento",
        "nuevoTelefono",
        "nuevoDireccion",
        "nuevoBarrio",
        "nuevoReferencia"

    ].forEach(id => {

        if (dom[id]) {

            dom[id].value = "";

        }

    });

    if (dom.nuevoNombre) {

        dom.nuevoNombre.value =
            dom.cliente?.value.trim() || "";

    }

    dom.modalClienteRapido.classList.remove("hidden");

    dom.nuevoNombre?.focus();

}


function cerrarModalClienteRapido() {

    dom.modalClienteRapido?.classList.add("hidden");

}


async function guardarClienteRapido() {

    const nombre =
        dom.nuevoNombre?.value.trim() || "";

    const documento =
        dom.nuevoDocumento?.value.trim() || "";

    const telefono =
        dom.nuevoTelefono?.value.trim() || "";

    const direccion =
        dom.nuevoDireccion?.value.trim() || "";

    const barrio =
        dom.nuevoBarrio?.value.trim() || "";

    const referencia =
        dom.nuevoReferencia?.value.trim() || "";

    if (!nombre) {

        mostrarError(
            "Debe ingresar el nombre del cliente."
        );

        return;

    }

    if (!direccion) {

        mostrarError(
            "Debe ingresar la dirección principal."
        );

        return;

    }

    if (dom.btnGuardarClienteRapido) {

        dom.btnGuardarClienteRapido.disabled = true;

        dom.btnGuardarClienteRapido.textContent =
            "Guardando...";

    }

    try {

        const respuesta = await apiFetch(

            "/clientes",

            "POST",

            {

                nombre,

                documento,

                telefono,

                email: "",

                direcciones: [

                    {

                        nombre: "Principal",

                        direccion,

                        barrio,

                        referencia,

                        principal: 1,

                        activo: 1

                    }

                ]

            }

        );

        if (respuesta?.status !== "success") {

            throw new Error(
                respuesta?.message ||
                "No fue posible crear el cliente."
            );

        }

        const clienteId =

            respuesta.cliente_id ||

            respuesta.data?.cliente_id ||

            respuesta.data?.id;

        if (!clienteId) {

            throw new Error(
                "El servidor creó el cliente, pero no devolvió su identificador."
            );

        }

        await seleccionarClientePorId(clienteId);

        cerrarModalClienteRapido();

        mostrarToast(
            "Cliente creado correctamente."
        );

    } catch (error) {

        console.error(error);

        mostrarError(error.message);

    } finally {

        if (dom.btnGuardarClienteRapido) {

            dom.btnGuardarClienteRapido.disabled = false;

            dom.btnGuardarClienteRapido.textContent =
                "Guardar Cliente";

        }

    }

}


async function buscarClientes() {

    const texto =
        dom.cliente?.value.trim() || "";

    clienteSeleccionado = null;

    if (texto.length < 2) {

        dom.listaClientes?.classList.add("hidden");

        if (dom.listaClientes) {

            dom.listaClientes.innerHTML = "";

        }

        return;

    }

    try {

        const respuesta = await apiFetch(

            `/clientes?search=${encodeURIComponent(texto)}`

        );

        const clientes =
            respuesta?.data?.items || [];

        renderClientes(clientes);

    } catch (error) {

        console.error(
            "Error buscando clientes:",
            error
        );

    }

}


function renderClientes(clientes) {

    if (!dom.listaClientes)
        return;

    dom.listaClientes.innerHTML = "";

    if (!clientes.length) {

        const mensaje = document.createElement("div");

        mensaje.className = "autocomplete-empty";

        mensaje.textContent = "Cliente no encontrado";

        const boton = document.createElement("button");

        boton.type = "button";

        boton.className =
            "btn-primary btn-crear-cliente";

        boton.textContent = "＋ Crear cliente nuevo";

        boton.addEventListener(
            "click",
            abrirModalClienteRapido
        );

        mensaje.appendChild(boton);

        dom.listaClientes.appendChild(mensaje);

    } else {

        clientes.forEach(cliente => {

            const opcion = document.createElement("button");

            opcion.type = "button";

            opcion.className = "autocomplete-item";

            opcion.textContent =

                `${cliente.nombre}${cliente.documento
                    ? ` · ${cliente.documento}`
                    : ""
                }`;

            opcion.addEventListener(
                "click",
                () => seleccionarCliente(cliente)
            );

            dom.listaClientes.appendChild(opcion);

        });

    }

    dom.listaClientes.classList.remove("hidden");

}


async function seleccionarClientePorId(clienteId) {

    const respuesta = await apiFetch(
        `/clientes/${clienteId}`
    );

    if (respuesta?.status === "success") {

        seleccionarCliente(respuesta.data);

    }

}


function seleccionarCliente(cliente) {

    clienteSeleccionado = Number(cliente.id);

    if (dom.cliente) {

        dom.cliente.value =
            cliente.nombre || "";

    }

    dom.listaClientes?.classList.add("hidden");

    if (tipoServicio === "DOMICILIO") {

        cargarDireccionesCliente(cliente.id);

    }

}


/* =====================================================
   DIRECCIONES
===================================================== */

function limpiarDirecciones() {

    direccionSeleccionada = null;

    if (dom.direccionEntrega) {

        dom.direccionEntrega.innerHTML = `

            <option value="">
                Seleccione una dirección...
            </option>

        `;

    }

    dom.infoDirecciones?.classList.add("hidden");

}


async function cargarDireccionesCliente(clienteId) {

    limpiarDirecciones();

    if (dom.infoDirecciones) {

        dom.infoDirecciones.textContent =
            "Cargando direcciones...";

        dom.infoDirecciones.classList.remove("hidden");

    }

    try {

        const respuesta = await apiFetch(
            `/clientes/${clienteId}`
        );

        if (respuesta?.status !== "success") {

            throw new Error(
                "No fue posible obtener las direcciones."
            );

        }

        const direcciones =
            respuesta.data?.direcciones || [];

        const activas = direcciones.filter(
            direccion => Boolean(direccion.activo)
        );

        if (!activas.length) {

            if (dom.infoDirecciones) {

                dom.infoDirecciones.textContent =
                    "Cliente sin direcciones activas registradas.";

                dom.infoDirecciones.classList.remove("hidden");

            }

            return;

        }

        activas.forEach(direccion => {

            const opcion = document.createElement("option");

            opcion.value = direccion.id;

            opcion.textContent =

                `${direccion.nombre || "Dirección"} - ${direccion.direccion}`;

            dom.direccionEntrega.appendChild(opcion);

            if (direccion.principal) {

                opcion.selected = true;

                direccionSeleccionada =
                    Number(direccion.id);

            }

        });

        dom.infoDirecciones?.classList.add("hidden");

    } catch (error) {

        console.error(error);

        if (dom.infoDirecciones) {

            dom.infoDirecciones.textContent =
                error.message;

            dom.infoDirecciones.classList.remove("hidden");

        }

    }

}


/* =====================================================
   CAMBIO DE MODALIDAD
===================================================== */

function cambiarTipoServicio() {

    tipoServicio = String(
        dom.tipoServicio?.value || "LLEVAR"
    ).toUpperCase();

    if (tipoServicio === "MESA") {

        dom.grupoMesa?.classList.remove("hidden");

    } else {

        dom.grupoMesa?.classList.add("hidden");

        if (dom.mesa) {

            dom.mesa.value = "";

        }

        mesaSeleccionada = null;

    }

    if (tipoServicio === "DOMICILIO") {

        dom.grupoDireccion?.classList.remove("hidden");

        if (clienteSeleccionado) {

            cargarDireccionesCliente(
                clienteSeleccionado
            );

        }

    } else {

        dom.grupoDireccion?.classList.add("hidden");

        limpiarDirecciones();

    }

    preciosCache.clear();

    actualizarPreciosCatalogo();

}


/* =====================================================
   EVENTOS DE LAS TARJETAS DEL PEDIDO
===================================================== */

function manejarEventosPedido(event) {

    const boton = event.target.closest(
        "[data-action]"
    );

    if (
        !boton ||
        !dom.divPedido?.contains(boton)
    ) {

        return;

    }

    const id = boton.dataset.itemId;

    const accion = boton.dataset.action;

    if (accion === "edit") {

        editarArticulo(id);

    }

    else if (accion === "duplicate") {

        duplicarArticulo(id);

    }

    else if (accion === "delete") {

        eliminarArticulo(id);

    }

}


// =====================================================
// ABRIR PRODUCTOS ADICIONALES
// =====================================================

function abrirProductosAdicionales() {

    if (editandoId) {

        mostrarToast(
            "Finalice o cancele la edición antes de agregar productos individuales.",
            "warning"
        );

        return;

    }

    if (articuloActual) {

        const continuar = window.confirm(
            "Tiene un menú o combo en construcción. ¿Desea descartarlo y agregar un producto adicional?"
        );

        if (!continuar)
            return;

        resetEditor();

    }

    // Mostrar panel del catálogo.
    mostrarPanel(dom.panelMenus);

    requestAnimationFrame(() => {

        const destino =
            dom.catalogoProductosSection ||
            dom.catalogoProductosGrid;

        if (!destino)
            return;

        destino.scrollIntoView({

            behavior: "smooth",

            block: "start"

        });

    });

}


/* =====================================================
   REGISTRAR EVENTOS
===================================================== */

function registrarEventos() {

    dom.tipoServicio?.addEventListener(
        "change",
        cambiarTipoServicio
    );

    dom.mesa?.addEventListener(
        "input",
        event => {

            mesaSeleccionada =
                event.target.value.trim();

        }
    );

    dom.cliente?.addEventListener(
        "input",
        buscarClientes
    );

    dom.direccionEntrega?.addEventListener(
        "change",
        () => {

            direccionSeleccionada =
                dom.direccionEntrega.value
                    ? Number(dom.direccionEntrega.value)
                    : null;

        }
    );

    dom.txtObservaciones?.addEventListener(
        "input",
        () => {

            if (articuloActual) {

                articuloActual.observaciones =
                    dom.txtObservaciones.value;

            }

        }
    );

    dom.categoriasCatalogoMenu?.addEventListener(
        "click",
        manejarClickCategorias
    );

    dom.btnAgregar?.addEventListener(
        "click",
        agregarArticuloActual
    );

    dom.btnCancelar?.addEventListener(
        "click",
        cancelarEdicion
    );

    dom.btnGuardar?.addEventListener(
        "click",
        guardarPedido
    );

    dom.divPedido?.addEventListener(
        "click",
        event => {

            manejarEventosPedido(event);

            manejarCantidadPedido(event);

        }
    );

    dom.btnAgregarAdicionRapida?.addEventListener(
        "click",
        abrirProductosAdicionales
    );

    dom.btnGuardarClienteRapido?.addEventListener(
        "click",
        guardarClienteRapido
    );

    dom.btnCancelarClienteRapido?.addEventListener(
        "click",
        cerrarModalClienteRapido
    );

    dom.btnCerrarModalClienteRapido?.addEventListener(
        "click",
        cerrarModalClienteRapido
    );

    dom.modalClienteRapido?.addEventListener(
        "click",
        event => {

            if (
                event.target === dom.modalClienteRapido
            ) {

                cerrarModalClienteRapido();

            }

        }
    );

}


/* =====================================================
   INICIALIZACION
===================================================== */

async function init() {

    cacheDOM();

    registrarEventos();

    // La página inicia mostrando el catálogo.
    dom.contenidoPedido?.classList.remove("hidden");

    mostrarPanel(dom.panelMenus);

    tipoServicio = String(
        dom.tipoServicio?.value || "LLEVAR"
    ).toUpperCase();

    if (dom.grupoMesa) {

        dom.grupoMesa.classList.toggle(
            "hidden",
            tipoServicio !== "MESA"
        );

    }

    if (dom.grupoDireccion) {

        dom.grupoDireccion.classList.toggle(
            "hidden",
            tipoServicio !== "DOMICILIO"
        );

    }

    await cargarCatalogo();

    renderPedido();

}


if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        init,
        { once: true }
    );

} else {

    init();

}