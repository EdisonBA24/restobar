import { apiFetch } from "./api.js";
import {
    Licorera,
    PedidoLicorera
} from "./models/licorera.js";


/* =====================================================
   CONFIGURACIÓN
===================================================== */

const LINEA_CODIGO = "LICORERA";

const MAX_CANTIDAD_LINEA = 99;


/* =====================================================
   ESTADO DEL MÓDULO
===================================================== */

let dom = {};

let lineaCatalogo = null;

let articulosCatalogo = [];

let pedido = new PedidoLicorera();

let tipoServicio = "LLEVAR";

let mesaSeleccionada = null;

let clienteSeleccionado = null;

let direccionSeleccionada = null;

let busquedaActual = "";

let categoriaActual = "";

let secuenciaPrecios = 0;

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

        "buscarProducto",

        "filtroCategoria",

        "catalogoProductosGrid",

        "divPedido",

        "mensajeVacio",

        "lblTotal",

        "lblCantidadItems",

        "btnGuardar",

        "loading",

        "toastContainer",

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


function normalizarTexto(valor) {

    return String(valor || "")

        .normalize("NFD")

        .replace(/[\u0300-\u036f]/g, "")

        .trim()

        .toLowerCase();

}


function estaActivo(valor) {

    return (
        valor === true ||
        valor === 1 ||
        String(valor).trim().toLowerCase() === "true" ||
        String(valor).trim() === "1"
    );

}


function iconoCategoria(categoria) {

    const texto = normalizarTexto(categoria);

    if (
        /mecato|papas|snack|paquete|galleta|dulce|chicharron/.test(texto)
    ) {
        return "🍟";
    }

    if (
        /gaseosa|bebida|agua|jugo|energetica/.test(texto)
    ) {
        return "🥤";
    }

    if (
        /licor|ron|aguardiente|whisky|vodka|cerveza|vino|tequila/.test(texto)
    ) {
        return "🥃";
    }

    return "🛒";

}


function mostrarToast(
    mensaje,
    tipo = "success"
) {

    const contenedor = dom.toastContainer;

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


/* =====================================================
   CARGAR CATÁLOGO COMERCIAL
===================================================== */

async function cargarCatalogo() {

    mostrarCargando(true);

    try {

        // ---------------------------------
        // CONSULTAR LÍNEAS
        // ---------------------------------

        const respuestaLineas = await apiFetch(
            "/catalogo/lineas"
        );

        if (respuestaLineas?.status !== "success") {

            throw new Error(
                respuestaLineas?.message ||
                "No fue posible consultar las líneas comerciales."
            );

        }

        // ---------------------------------
        // BUSCAR LICORERA
        // ---------------------------------

        lineaCatalogo = (
            respuestaLineas.data || []
        ).find(linea =>

            String(linea.codigo || "")
                .trim()
                .toUpperCase() === LINEA_CODIGO

            && estaActivo(linea.activo)

        );

        if (!lineaCatalogo) {

            articulosCatalogo = [];

            renderCatalogo();

            throw new Error(
                "No existe una línea comercial activa con código LICORERA."
            );

        }

        // ---------------------------------
        // CONSULTAR ARTÍCULOS
        // ---------------------------------

        const primera = await apiFetch(

            `/catalogo/items?linea_id=${lineaCatalogo.id}&page=1&page_size=100`

        );

        if (primera?.status !== "success") {

            throw new Error(
                primera?.message ||
                "No fue posible consultar los productos de Licorera."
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

        // ---------------------------------
        // SOLO PRODUCTOS INDIVIDUALES
        // ---------------------------------

        articulosCatalogo = items.filter(item =>

            String(item.tipo_item || "")
                .trim()
                .toUpperCase() === "PRODUCTO"

            && estaActivo(item.activo)

        );

        renderFiltroCategorias();

        await actualizarPreciosCatalogo();

    } catch (error) {

        console.error(
            "ERROR CARGANDO CATÁLOGO LICORERA:",
            error
        );

        articulosCatalogo = [];

        renderCatalogo();

        mostrarError(error.message);

    } finally {

        mostrarCargando(false);

    }

}


/* =====================================================
   RESOLVER PRECIO POR MODALIDAD
===================================================== */

async function resolverPrecio(
    itemId,
    forzar = false,
    servicio = tipoServicio
) {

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

        const resultado = (
            Number.isFinite(precio) &&
            precio > 0
        )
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


/* =====================================================
   ACTUALIZAR PRECIOS
===================================================== */

async function actualizarPreciosCatalogo() {

    const secuenciaActual = ++secuenciaPrecios;

    const servicioActual = tipoServicio;

    if (!articulosCatalogo.length) {

        renderCatalogo();

        renderPedido();

        return;

    }

    await Promise.all(

        articulosCatalogo.map(async articulo => {

            articulo.precioActual = await resolverPrecio(
                articulo.id,
                false,
                servicioActual
            );

        })

    );

    // Evitar que una consulta anterior reemplace
    // los precios de una modalidad más reciente.

    if (secuenciaActual !== secuenciaPrecios) {
        return;
    }

    pedido.items.forEach(item => {

        const articulo = articulosCatalogo.find(
            registro =>
                Number(registro.id) ===
                Number(item.catalogoItemId)
        );

        if (articulo) {

            item.actualizarPrecio(
                articulo.precioActual
            );

        }

    });

    renderCatalogo();

    renderPedido();

}


/* =====================================================
   FILTRO DE CATEGORÍAS
===================================================== */

function renderFiltroCategorias() {

    if (!dom.filtroCategoria) {
        return;
    }

    const categorias = [...new Set(

        articulosCatalogo

            .map(item =>
                String(item.categoria_nombre || "").trim()
            )

            .filter(Boolean)

    )].sort((a, b) =>
        a.localeCompare(b, "es")
    );

    dom.filtroCategoria.innerHTML = "";

    const opcionTodas = document.createElement("option");

    opcionTodas.value = "";

    opcionTodas.textContent = "Todas las categorías";

    dom.filtroCategoria.appendChild(
        opcionTodas
    );

    categorias.forEach(categoria => {

        const opcion = document.createElement("option");

        opcion.value = categoria;

        opcion.textContent = categoria;

        dom.filtroCategoria.appendChild(
            opcion
        );

    });

    if (categorias.includes(categoriaActual)) {

        dom.filtroCategoria.value = categoriaActual;

    } else {

        categoriaActual = "";

        dom.filtroCategoria.value = "";

    }

}


/* =====================================================
   FILTRAR PRODUCTOS
===================================================== */

function obtenerProductosFiltrados() {

    const texto = normalizarTexto(
        busquedaActual
    );

    return articulosCatalogo.filter(articulo => {

        const categoria = String(
            articulo.categoria_nombre || ""
        );

        const coincideCategoria = (
            !categoriaActual ||
            categoria === categoriaActual
        );

        const contenido = normalizarTexto([

            articulo.nombre,

            articulo.codigo,

            articulo.descripcion,

            articulo.categoria_nombre

        ].join(" "));

        const coincideBusqueda = (
            !texto ||
            contenido.includes(texto)
        );

        return (
            coincideCategoria &&
            coincideBusqueda
        );

    });

}


/* =====================================================
   CREAR TARJETA DE PRODUCTO
===================================================== */

function crearTarjetaProducto(articulo) {

    const tarjeta = document.createElement("article");

    tarjeta.className = "almuerzo-catalogo-card";

    // ---------------------------------
    // IMAGEN
    // ---------------------------------

    const media = document.createElement("div");

    media.className = "almuerzo-catalogo-image";

    const imagenUrl = String(
        articulo.imagen_url || ""
    ).trim();

    if (/^https?:\/\//i.test(imagenUrl)) {

        const imagen = document.createElement("img");

        imagen.src = imagenUrl;

        imagen.alt = articulo.nombre || "Producto";

        imagen.loading = "lazy";

        imagen.addEventListener(
            "error",
            () => {

                imagen.remove();

                const placeholder = document.createElement("div");

                placeholder.className =
                    "almuerzo-catalogo-placeholder";

                placeholder.textContent = iconoCategoria(
                    articulo.categoria_nombre
                );

                media.appendChild(placeholder);

            },
            { once: true }
        );

        media.appendChild(imagen);

    } else {

        const placeholder = document.createElement("div");

        placeholder.className =
            "almuerzo-catalogo-placeholder";

        placeholder.textContent = iconoCategoria(
            articulo.categoria_nombre
        );

        media.appendChild(placeholder);

    }

    //const badge = document.createElement("span");

    //badge.className = "almuerzo-catalogo-badge";

    //badge.textContent =
    //    articulo.categoria_nombre || "Licorera";

    //media.appendChild(badge);

    // ---------------------------------
    // CONTENIDO
    // ---------------------------------

    const contenido = document.createElement("div");

    contenido.className = "almuerzo-catalogo-content";

    const titulo = document.createElement("h3");

    titulo.textContent =
        articulo.nombre || "Producto";

    const codigo = document.createElement("small");

    codigo.textContent =
        articulo.producto_codigo || "";

    codigo.hidden = !codigo.textContent;

    const descripcion = document.createElement("p");

    descripcion.className =
        "almuerzo-catalogo-description";

    descripcion.textContent =
        articulo.descripcion || "Producto disponible para la venta.";

    const meta = document.createElement("div");

    meta.className = "almuerzo-catalogo-meta";

    const precio = document.createElement("strong");

    const tienePrecio = (
        articulo.precioActual !== null &&
        articulo.precioActual !== undefined
    );

    precio.textContent = tienePrecio

        ? formatearMoneda(articulo.precioActual)

        : "Sin precio";

    meta.appendChild(precio);

    const boton = document.createElement("button");

    boton.type = "button";

    boton.className =
        "almuerzo-catalogo-button";

    boton.disabled = !tienePrecio;

    boton.textContent = tienePrecio

        ? "＋ Agregar al pedido"

        : "Precio no configurado";

    boton.addEventListener(
        "click",
        () => agregarProducto(articulo)
    );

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


/* =====================================================
   RENDERIZAR CATÁLOGO
===================================================== */

function renderCatalogo() {

    if (!dom.catalogoProductosGrid) {
        return;
    }

    const productos = obtenerProductosFiltrados();

    dom.catalogoProductosGrid.innerHTML = "";

    if (!productos.length) {

        const vacio = document.createElement("div");

        vacio.className =
            "almuerzo-catalogo-vacio";

        vacio.textContent = articulosCatalogo.length

            ? "No hay productos que coincidan con la búsqueda."

            : "No hay productos activos configurados en LICORERA.";

        dom.catalogoProductosGrid.appendChild(
            vacio
        );

        return;

    }

    productos.forEach(producto => {

        dom.catalogoProductosGrid.appendChild(
            crearTarjetaProducto(producto)
        );

    });

}


/* =====================================================
   AGREGAR PRODUCTO
===================================================== */

async function agregarProducto(articulo) {

    try {

        mostrarCargando(true);

        const servicioActual = tipoServicio;

        const precio = await resolverPrecio(
            articulo.id,
            true,
            servicioActual
        );

        if (servicioActual !== tipoServicio) {

            throw new Error(
                "La modalidad de servicio cambió. Vuelva a agregar el producto."
            );

        }

        if (precio === null) {

            throw new Error(
                `${articulo.nombre} no tiene un precio configurado para ${tipoServicio}.`
            );

        }

        const existente = pedido.items.find(item =>

            Number(item.catalogoItemId) ===
            Number(articulo.id)

        );

        if (
            existente &&
            Number(existente.cantidad) >= MAX_CANTIDAD_LINEA
        ) {

            throw new Error(
                `La cantidad máxima por producto es ${MAX_CANTIDAD_LINEA}.`
            );

        }

        const nuevo = new Licorera({

            catalogoItemId: Number(articulo.id),

            codigoCatalogo: articulo.codigo,

            lineaCodigo: LINEA_CODIGO,

            tipoCatalogo: "PRODUCTO",

            nombre: articulo.nombre,

            categoriaNombre: articulo.categoria_nombre,

            imagenUrl: articulo.imagen_url,

            descripcion: articulo.descripcion,

            precioBase: precio,

            precio: precio,

            precioDisponible: true,

            cantidad: 1

        });

        if (existente) {

            existente.actualizarPrecio(precio);

            existente.cantidad += 1;

        } else {

            pedido.agregar(nuevo);

        }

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
   CANTIDADES DEL PEDIDO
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

    const item = pedido.buscar(
        boton.dataset.itemId
    );

    if (!item) {
        return;
    }

    let cantidad = Number(
        item.cantidad || 1
    );

    if (
        boton.dataset.qtyAction === "increment"
    ) {

        cantidad++;

    } else if (
        boton.dataset.qtyAction === "decrement"
    ) {

        cantidad--;

    } else {

        return;

    }

    if (cantidad < 1) {

        mostrarToast(
            "La cantidad mínima es 1. Utilice Eliminar para retirar el producto.",
            "warning"
        );

        return;

    }

    if (cantidad > MAX_CANTIDAD_LINEA) {

        mostrarToast(
            `La cantidad máxima es ${MAX_CANTIDAD_LINEA}.`,
            "warning"
        );

        return;

    }

    item.cantidad = cantidad;

    renderPedido();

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

    const item = pedido.buscar(
        boton.dataset.itemId
    );

    if (!item) {
        return;
    }

    if (boton.dataset.action === "delete") {

        pedido.eliminar(item.id);

        renderPedido();

        mostrarToast(
            `${item.nombre} eliminado del pedido.`,
            "info"
        );

    }

}


/* =====================================================
   TARJETA DEL PEDIDO
===================================================== */

function crearTarjetaPedido(
    item,
    numero
) {

    const envoltura = document.createElement("div");

    envoltura.className = "pedido-item";

    const tarjeta = document.createElement("div");

    tarjeta.className = "pedido-card";

    // ---------------------------------
    // CABECERA
    // ---------------------------------

    const cabecera = document.createElement("div");

    cabecera.className = "pedido-card-header";

    const informacion = document.createElement("div");

    const titulo = document.createElement("div");

    titulo.className = "pedido-titulo";

    titulo.textContent = item.nombre;

    const subtitulo = document.createElement("div");

    subtitulo.className = "pedido-subtitulo";

    subtitulo.textContent =
        `${item.categoriaNombre} · Producto ${numero}`;

    informacion.append(
        titulo,
        subtitulo
    );

    const precio = document.createElement("div");

    precio.className = "pedido-precio";

    precio.textContent = formatearMoneda(
        item.subtotal()
    );

    const detallePrecio = document.createElement("small");

    detallePrecio.textContent =
        `${item.cantidad} × ${formatearMoneda(item.precio)}`;

    precio.appendChild(detallePrecio);

    cabecera.append(
        informacion,
        precio
    );

    // ---------------------------------
    // CANTIDAD
    // ---------------------------------

    const cantidad = document.createElement("div");

    cantidad.className = "pedido-menu-quantity";

    const etiquetaCantidad = document.createElement("span");

    etiquetaCantidad.textContent = "Unidades";

    const controles = document.createElement("div");

    controles.className = "pedido-menu-stepper";

    const btnMenos = document.createElement("button");

    btnMenos.type = "button";

    btnMenos.className = "pedido-menu-qty-btn";

    btnMenos.dataset.qtyAction = "decrement";

    btnMenos.dataset.itemId = item.id;

    btnMenos.textContent = "−";

    const numeroCantidad = document.createElement("strong");

    numeroCantidad.textContent = item.cantidad;

    const btnMas = document.createElement("button");

    btnMas.type = "button";

    btnMas.className = "pedido-menu-qty-btn";

    btnMas.dataset.qtyAction = "increment";

    btnMas.dataset.itemId = item.id;

    btnMas.textContent = "+";

    controles.append(
        btnMenos,
        numeroCantidad,
        btnMas
    );

    cantidad.append(
        etiquetaCantidad,
        controles
    );

    // ---------------------------------
    // ACCIONES
    // ---------------------------------

    const footer = document.createElement("div");

    footer.className = "pedido-card-footer";

    const btnEliminar = document.createElement("button");

    btnEliminar.type = "button";

    btnEliminar.className = "btn btn-danger";

    btnEliminar.dataset.action = "delete";

    btnEliminar.dataset.itemId = item.id;

    btnEliminar.textContent = "Eliminar";

    footer.appendChild(btnEliminar);

    tarjeta.append(
        cabecera,
        cantidad,
        footer
    );

    envoltura.appendChild(tarjeta);

    return envoltura;

}


/* =====================================================
   RENDERIZAR PEDIDO
===================================================== */

function renderPedido() {

    if (!dom.divPedido) {
        return;
    }

    dom.divPedido.innerHTML = "";

    const hayProductos = pedido.items.length > 0;

    dom.mensajeVacio?.classList.toggle(
        "hidden",
        hayProductos
    );

    pedido.items.forEach((item, indice) => {

        dom.divPedido.appendChild(

            crearTarjetaPedido(
                item,
                indice + 1
            )

        );

    });

    actualizarResumenPedido();

}


/* =====================================================
   RESUMEN
===================================================== */

function actualizarResumenPedido() {

    if (dom.lblTotal) {

        dom.lblTotal.textContent =
            formatearMoneda(pedido.getTotal());

    }

    if (dom.lblCantidadItems) {

        dom.lblCantidadItems.textContent =
            pedido.getCantidadUnidades();

    }

}


/* =====================================================
   BUSCAR CLIENTES
===================================================== */

async function buscarClientes() {

    const texto = dom.cliente?.value.trim() || "";

    clienteSeleccionado = null;

    if (tipoServicio === "DOMICILIO") {

        limpiarDirecciones();

    }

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
            "ERROR BUSCANDO CLIENTES:",
            error
        );

    }

}


/* =====================================================
   RENDERIZAR CLIENTES
===================================================== */

function renderClientes(clientes) {

    if (!dom.listaClientes) {
        return;
    }

    dom.listaClientes.innerHTML = "";

    if (!clientes.length) {

        const mensaje = document.createElement("div");

        mensaje.className = "autocomplete-empty";

        mensaje.textContent = "Cliente no encontrado.";

        const boton = document.createElement("button");

        boton.type = "button";

        boton.className = "btn-primary btn-crear-cliente";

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
                `${cliente.nombre}${cliente.documento ? ` · ${cliente.documento}` : ""}`;

            opcion.addEventListener(
                "click",
                () => seleccionarCliente(cliente)
            );

            dom.listaClientes.appendChild(opcion);

        });

    }

    dom.listaClientes.classList.remove("hidden");

}


/* =====================================================
   SELECCIONAR CLIENTE
===================================================== */

function seleccionarCliente(cliente) {

    clienteSeleccionado = Number(cliente.id);

    if (dom.cliente) {

        dom.cliente.value =
            cliente.nombre || "";

    }

    dom.listaClientes?.classList.add("hidden");

    if (tipoServicio === "DOMICILIO") {

        cargarDireccionesCliente(
            cliente.id
        );

    }

}


async function seleccionarClientePorId(clienteId) {

    const respuesta = await apiFetch(
        `/clientes/${clienteId}`
    );

    if (respuesta?.status === "success") {

        seleccionarCliente(
            respuesta.data
        );

    } else {

        throw new Error(
            respuesta?.message ||
            "No fue posible recuperar el cliente."
        );

    }

}


/* =====================================================
   MODAL CLIENTE RÁPIDO
===================================================== */

function abrirModalClienteRapido() {

    if (!dom.modalClienteRapido) {
        return;
    }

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
                "El servidor no devolvió el identificador del cliente."
            );

        }

        await seleccionarClientePorId(
            clienteId
        );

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


/* =====================================================
   DIRECCIONES DEL CLIENTE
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
            "Consultando direcciones...";

        dom.infoDirecciones.classList.remove("hidden");

    }

    try {

        const respuesta = await apiFetch(
            `/clientes/${clienteId}`
        );

        if (respuesta?.status !== "success") {

            throw new Error(
                "No fue posible consultar las direcciones."
            );

        }

        const direcciones = (
            respuesta.data?.direcciones || []
        ).filter(direccion =>
            estaActivo(direccion.activo)
        );

        if (!direcciones.length) {

            if (dom.infoDirecciones) {

                dom.infoDirecciones.textContent =
                    "El cliente no tiene direcciones activas registradas.";

                dom.infoDirecciones.classList.remove("hidden");

            }

            return;

        }

        direcciones.forEach(direccion => {

            const opcion = document.createElement("option");

            opcion.value = direccion.id;

            opcion.textContent =
                `${direccion.nombre || "Dirección"} - ${direccion.direccion}`;

            dom.direccionEntrega?.appendChild(opcion);

            if (estaActivo(direccion.principal)) {

                opcion.selected = true;

                direccionSeleccionada =
                    Number(direccion.id);

            }

        });

        if (!direccionSeleccionada) {

            direccionSeleccionada =
                Number(direcciones[0].id);

            if (dom.direccionEntrega) {

                dom.direccionEntrega.value =
                    String(direccionSeleccionada);

            }

        }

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
   MODALIDAD DE SERVICIO
===================================================== */

async function cambiarTipoServicio() {

    tipoServicio = String(
        dom.tipoServicio?.value || "LLEVAR"
    ).trim().toUpperCase();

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

            await cargarDireccionesCliente(
                clienteSeleccionado
            );

        }

    } else {

        dom.grupoDireccion?.classList.add("hidden");

        limpiarDirecciones();

    }

    preciosCache.clear();

    await actualizarPreciosCatalogo();

}


/* =====================================================
   VALIDAR PEDIDO
===================================================== */

function validarPedidoCompleto() {

    if (!pedido.items.length) {

        return "Debe agregar al menos un producto de Licorera.";

    }

    if (!tipoServicio) {

        return "Seleccione el tipo de servicio.";

    }

    if (
        tipoServicio === "MESA" &&
        !mesaSeleccionada
    ) {

        return "Debe indicar el número de mesa.";

    }

    if (tipoServicio === "DOMICILIO") {

        if (!clienteSeleccionado) {

            return "Para un domicilio debe seleccionar un cliente.";

        }

        if (!direccionSeleccionada) {

            return "Debe seleccionar una dirección de entrega.";

        }

    }

    const sinPrecio = pedido.items.find(item =>

        !item.precioDisponible ||
        Number(item.precio) <= 0

    );

    if (sinPrecio) {

        return `El producto ${sinPrecio.nombre} no tiene precio configurado.`;

    }

    return null;

}


/* =====================================================
   CONSTRUIR DETALLES
===================================================== */

function construirDetallesPedido() {

    return pedido.items.map(item => ({

        tipo_item: "PRODUCTO",

        catalogo_item_id:
            Number(item.catalogoItemId),

        cantidad:
            Number(item.cantidad),

        precio:
            Number(item.precio),

        observaciones:
            item.observaciones || "",

        componentes: []

    }));

}


/* =====================================================
   CONSTRUIR PEDIDO
===================================================== */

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

            `Pedido de Licorera registrado correctamente. Total: ${formatearMoneda(respuesta.data?.total || 0)
            }.`

        );

        limpiarDespuesGuardar();

    } catch (error) {

        console.error(
            "ERROR GUARDANDO PEDIDO LICORERA:",
            error
        );

        mostrarError(error.message);

    } finally {

        mostrarCargando(false);

    }

}


/* =====================================================
   LIMPIAR PEDIDO
===================================================== */

function limpiarDespuesGuardar() {

    pedido.limpiar();

    busquedaActual = "";

    categoriaActual = "";

    if (dom.buscarProducto) {
        dom.buscarProducto.value = "";
    }

    if (dom.filtroCategoria) {
        dom.filtroCategoria.value = "";
    }

    if (dom.cliente) {
        dom.cliente.value = "";
    }

    clienteSeleccionado = null;

    direccionSeleccionada = null;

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

    dom.listaClientes?.classList.add("hidden");

    limpiarDirecciones();

    preciosCache.clear();

    actualizarPreciosCatalogo();

    renderCatalogo();

    renderPedido();

}


/* =====================================================
   EVENTOS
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

    dom.buscarProducto?.addEventListener(
        "input",
        event => {

            busquedaActual =
                event.target.value || "";

            renderCatalogo();

        }
    );

    dom.filtroCategoria?.addEventListener(
        "change",
        event => {

            categoriaActual =
                event.target.value || "";

            renderCatalogo();

        }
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

            if (event.target === dom.modalClienteRapido) {

                cerrarModalClienteRapido();

            }

        }
    );

    document.addEventListener(
        "click",
        event => {

            if (
                dom.listaClientes &&
                dom.cliente &&
                !dom.listaClientes.contains(event.target) &&
                event.target !== dom.cliente
            ) {

                dom.listaClientes.classList.add("hidden");

            }

        }
    );

    document.addEventListener(
        "keydown",
        event => {

            if (event.key === "Escape") {

                cerrarModalClienteRapido();

                dom.listaClientes?.classList.add("hidden");

            }

        }
    );

}


/* =====================================================
   INICIALIZACIÓN
===================================================== */

async function init() {

    cacheDOM();

    registrarEventos();

    tipoServicio = String(
        dom.tipoServicio?.value || "LLEVAR"
    ).trim().toUpperCase();

    dom.grupoMesa?.classList.toggle(
        "hidden",
        tipoServicio !== "MESA"
    );

    dom.grupoDireccion?.classList.toggle(
        "hidden",
        tipoServicio !== "DOMICILIO"
    );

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