import { API_URL, apiFetch } from "./api.js";
import { TablaUI } from "./tablas.js";

let productos = [];
let tiposIVA = [];
let proveedores = [];

let proveedorSeleccionado = null;
let compraEditandoId = null;

// =====================================
// FILTROS DEL LISTADO
// =====================================

const filtrosCompras = {

    periodo: "mes_actual",

    fecha_inicio: "",

    fecha_fin: "",

    proveedor_id: "",

    buscar: ""

};

const STORAGE_PAGE_SIZE = "compras_page_size";

//SE AGREGAR AL IMPORTA TABLAS.JS
let tablaCompras = null;

let timeoutBusqueda = null;

document.addEventListener("DOMContentLoaded", async () => {

    await cargarProductos();

    await cargarProveedores();

    await cargarTiposIVA();

    //SE AGREGA AL IMPORTA TABLAS.JS
    tablaCompras = new TablaUI({

        nombre: "compras",

        callback: () => cargarCompras(),

        tabla: "#tablaComprasTabla",

        pageSize: "#pageSizeCompras",

        btnAnterior: "#btnPaginaAnterior",

        btnSiguiente: "#btnPaginaSiguiente",

        numeros: "#numerosPaginacion",

        resumen: "#resumenPaginacionCompras",

        info: "#infoPaginacionCompras"

    }).init(); //SE AGREGA .INIT() POR AJUSTE EL TABLAS.JS

    const pageSizeGuardado = Number(
        localStorage.getItem(STORAGE_PAGE_SIZE)
    ) || 10;

    inicializarFechaCompra();

    inicializarFiltrosCompras();

    inicializarBuscadorProveedor();

    inicializarOrdenamiento();

    const btnAgregarProducto = document.getElementById("btnAgregarProducto");

    if (btnAgregarProducto) {
        btnAgregarProducto.addEventListener("click", agregarProducto);
    }

    const btnExportar = document.getElementById("btnExportarCompras");

    if (btnExportar) {

        btnExportar.addEventListener(
            "click",
            exportarComprasExcel
        );

    }

    if (document.getElementById("tablaCompras")) {
        cargarCompras();
    }

    const form = document.getElementById("compraForm");

    if (form) {

        form.addEventListener("submit", async (e) => {

            e.preventDefault();

            await guardarCompra();

        });

    }

});


// ======================================================
// MÓDULO COMPRAS
//
// Este módulo únicamente registra compras de proveedores.
//
// La lógica de negocio (actualización de stock y cálculo
// del costo promedio) se ejecuta exclusivamente en el
// backend.
//
// En el futuro, el módulo Inventario será responsable de:
// - Kardex
// - Movimientos
// - Ajustes
// - Transferencias
// - Consumos por recetas
//
// Este frontend continuará enviando únicamente los datos
// de la compra.
// ======================================================
//function ordenarPor(columna) {

//    tablaCompras.toggleOrden(columna);

//}

function actualizarIndicadoresOrden() {

    document
        .querySelectorAll("th[data-sort]")
        .forEach(th => {

            const icono = th.querySelector(".sort-icon");

            if (!icono) return;

            if (th.dataset.sort !== tablaCompras.sortBy) {

                icono.textContent = "⇅";
                return;

            }

            icono.textContent =
                tablaCompras.sortOrder === "asc"
                    ? "▲"
                    : "▼";

        });

}


// =============================
// CARGAR TIPOS DE IVA
// =============================
async function cargarTiposIVA() {
    try {
        const res = await apiFetch("/compras/tipos-iva");

        if (!res || res.status === "error") {
            tiposIVA = [];
            return;
        }

        tiposIVA = res.data || [];

    } catch (error) {
        console.error("Error cargando tipos de IVA:", error);
        tiposIVA = [];
    }
}

// =============================
// GENERAR SELECT DE TIPO DE IVA
// =============================
function generarSelectIVA(selectedId = "") {

    let html = `<select class="form-select tipoIVA">`;

    html += `<option value="">Seleccione...</option>`;

    tiposIVA.forEach(iva => {

        html += `
            <option value="${iva.id}"
                ${Number(selectedId) === Number(iva.id) ? "selected" : ""}>
                ${iva.descripcion}
            </option>
        `;

    });

    html += `</select>`;

    return html;
}


// =============================
// CARGAR PRODUCTOS
// =============================
async function cargarProductos() {
    try {
        const res = await apiFetch("/productos/autocomplete");

        // 🔥 PROTECCIÓN
        if (!res || res.status === "error") {
            mostrarMensaje("Error cargando productos ❌", "error");
            return;
        }

        const TIPOS_COMPRABLES = [
            "INSUMO",
            "LICOR",
            "LICORES",
            "BEBIDA",
            "BEBIDAS",
            "MECATO",
            "INGREDIENTE",
            "INGREDIENTES"
        ];

        productos = (res.data || []).filter(p =>
            TIPOS_COMPRABLES.includes((p.tipo || "").toUpperCase())
        );

    } catch (error) {
        console.error("Error productos:", error);
        mostrarMensaje("Error cargando productos ❌", "error");
    }
}

// =============================
// CARGAR PROVEEDORES
// =============================
async function cargarProveedores() {

    try {

        const res = await apiFetch(
            "/proveedores/autocomplete"
        );

        if (!res || res.status === "error") {

            proveedores = [];

            return;

        }

        //proveedores = res.data || [];
        proveedores = Array.isArray(res.data)
            ? res.data
            : Array.isArray(res.data?.items)
                ? res.data.items
                : [];

    } catch (error) {

        console.error(error);

        proveedores = [];

    }

}

function mostrarListaProveedores(lista) {

    const contenedor = document.getElementById("listaProveedores");

    if (!contenedor) return;

    if (lista.length === 0) {

        contenedor.innerHTML = "";

        contenedor.classList.add("hidden");

        return;

    }

    contenedor.innerHTML = lista.map(p => `
        <div
            class="autocomplete-item"
            data-id="${p.id}">
            <strong>${p.nombre}</strong>
            <small>${p.nit || ""}</small>
        </div>
    `).join("");

    contenedor.classList.remove("hidden");

}

function filtrarProveedores(texto) {

    texto = texto.trim().toLowerCase();

    if (!texto) {

        mostrarListaProveedores([]);

        return;

    }

    const resultado = proveedores.filter(p =>
        (p.nombre || "")
            .toLowerCase()
            .includes(texto)
    );

    mostrarListaProveedores(resultado);

}

function seleccionarProveedor(id) {

    const proveedor = proveedores.find(
        p => Number(p.id) === Number(id)
    );

    if (!proveedor) return;

    proveedorSeleccionado = proveedor;

    document.getElementById("proveedorBusqueda").value =
        proveedor.nombre;

    document.getElementById("proveedorId").value =
        proveedor.id;

    mostrarListaProveedores([]);

}

function inicializarBuscadorProveedor() {

    const input = document.getElementById("proveedorBusqueda");

    const lista = document.getElementById("listaProveedores");

    if (!input || !lista) return;

    input.addEventListener("input", e => {

        proveedorSeleccionado = null;

        document.getElementById("proveedorId").value = "";

        filtrarProveedores(e.target.value);

    });

    lista.addEventListener("click", e => {

        const item = e.target.closest(".autocomplete-item");

        if (!item) return;

        seleccionarProveedor(item.dataset.id);

    });

    document.addEventListener("click", e => {

        if (
            !input.contains(e.target) &&
            !lista.contains(e.target)
        ) {

            lista.classList.add("hidden");

        }

    });

}

function inicializarFechaCompra() {

    const input = document.getElementById("fechaCompra");

    if (!input) return;

    const hoy = new Date();

    const yyyy = hoy.getFullYear();

    const mm = String(hoy.getMonth() + 1).padStart(2, "0");

    const dd = String(hoy.getDate()).padStart(2, "0");

    input.value = `${yyyy}-${mm}-${dd}`;

}


// =============================
// AGREGAR PRODUCTO
// =============================
function agregarProducto() {

    const container = document.getElementById("productosContainer");

    const indice =
        container.querySelectorAll(".producto-card").length + 1;

    const id = `producto_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    container.insertAdjacentHTML(
        "beforeend",
        crearCardProducto(id, indice)
    );

    const card = container.lastElementChild;

    inicializarCardProducto(card);

}

function crearCardProducto(id, indice) {

    return `
        <div class="producto-card" data-id="${id}">

            <div class="producto-card-header">

                <h4>Producto ${indice}</h4>

                <button
                    type="button"
                    class="btn-icon btn-danger eliminar-producto">

                    🗑

                </button>

            </div>

            <div class="form-grid">

                <div class="form-group">

                    <label>Producto</label>

                    <input type="hidden" class="productoId">

                    <input type="text" class="productoBusqueda" placeholder="Buscar producto..." autocomplete="off">

                    <div class="autocomplete-list hidden"></div>

                </div>

                <div class="form-group">

                    <label>Cantidad</label>

                    <input
                        type="number"
                        class="cantidadProducto"
                        min="1">

                </div>

                <div class="form-group">

                    <label>Precio Unitario</label>

                    <input
                        type="number"
                        class="precioProducto"
                        min="0">

                </div>

                <div class="form-group">

                    <label>IVA</label>

                    ${generarSelectIVA()}

                </div>

            </div>

            <div class="producto-totales">

                <div>

                    <span>Subtotal</span>

                    <strong class="subtotalProducto">$0</strong>

                </div>

                <div>

                    <span>IVA</span>

                    <strong class="ivaProducto">$0</strong>

                </div>

                <div>

                    <span>Total</span>

                    <strong class="totalProducto">$0</strong>

                </div>

            </div>

        </div>
    `;

}

// =============================
// INICIALIZAR CARD
// =============================
function inicializarCardProducto(card) {

    inicializarAutocompleteProducto(card);

    inicializarEventosCard(card);

    inicializarEliminar(card);

}

function inicializarAutocompleteProducto(card) {

    const input = card.querySelector(".productoBusqueda");
    const lista = card.querySelector(".autocomplete-list");
    const hidden = card.querySelector(".productoId");

    if (!input || !lista || !hidden) return;

    input.addEventListener("input", () => {

        hidden.value = "";

        const texto = input.value.trim().toLowerCase();

        if (!texto) {
            lista.innerHTML = "";
            lista.classList.add("hidden");
            return;
        }

        const filtrados = productos.filter(p =>
            (p.nombre || "").toLowerCase().includes(texto)
        );

        mostrarListaProductos(card, filtrados);

    });

    lista.addEventListener("click", (e) => {

        const item = e.target.closest(".autocomplete-item");

        if (!item) return;

        seleccionarProducto(card, Number(item.dataset.id));

    });

    document.addEventListener("click", (e) => {

        if (
            !input.contains(e.target) &&
            !lista.contains(e.target)
        ) {
            lista.classList.add("hidden");
        }

    });

}

function inicializarEventosCard(card) {

    const cantidad = card.querySelector(".cantidadProducto");
    const precio = card.querySelector(".precioProducto");
    const iva = card.querySelector(".tipoIVA");

    [cantidad, precio, iva].forEach(control => {

        if (!control) return;

        control.addEventListener("input", () => calcularCard(card));
        control.addEventListener("change", () => calcularCard(card));

    });

}

function calcularCard(card) {

    const cantidad =
        parseFloat(card.querySelector(".cantidadProducto").value) || 0;

    const precio =
        parseFloat(card.querySelector(".precioProducto").value) || 0;

    const tipoIVA =
        Number(card.querySelector(".tipoIVA").value);

    let porcentajeIVA = 0;

    const iva = tiposIVA.find(i => Number(i.id) === tipoIVA);

    if (iva) {
        porcentajeIVA = Number(iva.porcentaje);
    }

    const subtotal = cantidad * precio;

    const valorIVA = subtotal * porcentajeIVA / 100;

    const total = subtotal + valorIVA;

    card.querySelector(".subtotalProducto").textContent =
        formatoMoneda(subtotal);

    card.querySelector(".ivaProducto").textContent =
        formatoMoneda(valorIVA);

    card.querySelector(".totalProducto").textContent =
        formatoMoneda(total);

    actualizarResumenCompra();

}

function actualizarResumenCompra() {

    let subtotal = 0;
    let iva = 0;
    let total = 0;

    document.querySelectorAll(".producto-card").forEach(card => {

        const cantidad =
            parseFloat(card.querySelector(".cantidadProducto").value) || 0;

        const precio =
            parseFloat(card.querySelector(".precioProducto").value) || 0;

        const tipoIVA =
            Number(card.querySelector(".tipoIVA").value);

        let porcentaje = 0;

        const tipo = tiposIVA.find(t => Number(t.id) === tipoIVA);

        if (tipo) {
            porcentaje = Number(tipo.porcentaje);
        }

        const sub = cantidad * precio;
        const ivaLinea = sub * porcentaje / 100;

        subtotal += sub;
        iva += ivaLinea;
        total += sub + ivaLinea;

    });

    document.getElementById("subtotalCompra").textContent =
        formatoMoneda(subtotal);

    document.getElementById("ivaCompra").textContent =
        formatoMoneda(iva);

    document.getElementById("totalCompra").textContent =
        formatoMoneda(total);

}

function mostrarListaProductos(card, listaProductos) {

    const lista = card.querySelector(".autocomplete-list");

    if (!lista) return;

    if (listaProductos.length === 0) {

        lista.innerHTML = "";
        lista.classList.add("hidden");
        return;

    }

    lista.innerHTML = listaProductos.map(producto => `

        <div
            class="autocomplete-item"
            data-id="${producto.id}">

            <strong>${producto.nombre}</strong><br>

            <small>
                ${producto.categoria || ""}
                ${producto.unidad ? " • " + producto.unidad : ""}
            </small>

        </div>

    `).join("");

    lista.classList.remove("hidden");

}

function seleccionarProducto(card, productoId) {

    const producto = productos.find(
        p => Number(p.id) === Number(productoId)
    );

    if (!producto) return;

    card.querySelector(".productoId").value = producto.id;

    card.querySelector(".productoBusqueda").value = producto.nombre;

    const selectIVA = card.querySelector(".tipoIVA");

    if (selectIVA && producto.tipo_iva_id) {
        selectIVA.value = producto.tipo_iva_id;
    }

    card.querySelector(".autocomplete-list")
        .classList.add("hidden");

}

function inicializarEliminar(card) {

    const boton = card.querySelector(".eliminar-producto");

    if (!boton) return;

    boton.addEventListener("click", () => {

        card.remove();

        renumerarTarjetas();

        actualizarResumenCompra();

    });

}

function renumerarTarjetas() {

    document
        .querySelectorAll(".producto-card")
        .forEach((card, index) => {

            const titulo = card.querySelector("h4");

            if (titulo) {
                titulo.textContent = `Producto ${index + 1}`;
            }

        });

}

// =============================
// GUARDAR / ACTUALIZAR COMPRA
// =============================
window.guardarCompra = async function () {

    const proveedor_id = Number(
        document.getElementById("proveedorId").value
    );

    const fecha =
        document.getElementById("fechaCompra").value;

    const tarjetas =
        document.querySelectorAll(".producto-card");

    // =========================================
    // VALIDAR PROVEEDOR
    // =========================================

    if (!proveedor_id) {

        mostrarMensaje(
            "Seleccione un proveedor ⚠️",
            "warning"
        );

        document
            .getElementById("proveedorBusqueda")
            .focus();

        return;
    }

    // =========================================
    // VALIDAR FECHA
    // =========================================

    if (!fecha) {

        mostrarMensaje(
            "Seleccione la fecha de la compra ⚠️",
            "warning"
        );

        document
            .getElementById("fechaCompra")
            .focus();

        return;
    }

    // =========================================
    // VALIDAR PRODUCTOS
    // =========================================

    if (tarjetas.length === 0) {

        mostrarMensaje(
            "Agrega productos ⚠️",
            "warning"
        );

        return;
    }

    const detalles = [];

    for (const card of tarjetas) {

        const producto_id = Number(
            card
                .querySelector(".productoId")
                .value
        );

        const cantidad = parseFloat(
            card
                .querySelector(".cantidadProducto")
                .value
        );

        const precio = parseFloat(
            card
                .querySelector(".precioProducto")
                .value
        );

        const tipo_iva_id = Number(
            card
                .querySelector(".tipoIVA")
                .value
        );

        // =====================================
        // VALIDACIÓN
        // =====================================

        if (!producto_id) {

            mostrarMensaje(
                "Seleccione un producto en todas las líneas ⚠️",
                "warning"
            );

            return;
        }

        if (!cantidad || cantidad <= 0) {

            mostrarMensaje(
                "La cantidad debe ser mayor que cero ⚠️",
                "warning"
            );

            return;
        }

        if (!precio || precio <= 0) {

            mostrarMensaje(
                "El precio unitario debe ser mayor que cero ⚠️",
                "warning"
            );

            return;
        }

        if (!tipo_iva_id) {

            mostrarMensaje(
                "Seleccione el IVA en todas las líneas ⚠️",
                "warning"
            );

            return;
        }

        detalles.push({

            producto_id,

            cantidad,

            precio_unitario: precio,

            tipo_iva_id

        });

    }

    // =========================================
    // DATOS
    // =========================================

    const datos = {

        proveedor_id,

        fecha,

        detalles

    };

    try {

        // =====================================
        // NUEVA COMPRA
        // =====================================

        if (!compraEditandoId) {

            console.log(
                "===== REGISTRANDO COMPRA ====="
            );

            console.log(
                "Proveedor:",
                proveedor_id
            );

            console.log(
                "Fecha:",
                fecha
            );

            console.log(
                "Detalles:",
                detalles
            );

            const res = await apiFetch(
                "/compras",
                "POST",
                datos
            );

            if (
                !res ||
                res.status === "error"
            ) {

                mostrarMensaje(
                    res?.message ||
                    "Error en compra ❌",
                    "error"
                );

                return;
            }

            mostrarMensaje(
                "Compra registrada correctamente ✅",
                "success"
            );

        }

        // =====================================
        // EDITAR COMPRA
        // =====================================

        else {

            console.log(
                "===== ACTUALIZANDO COMPRA ====="
            );

            console.log(
                "Compra ID:",
                compraEditandoId
            );

            console.log(
                "Datos:",
                datos
            );

            const res = await apiFetch(
                `/compras/${compraEditandoId}`,
                "PUT",
                datos
            );

            if (
                !res ||
                res.status === "error"
            ) {

                mostrarMensaje(
                    res?.message ||
                    "Error actualizando compra ❌",
                    "error"
                );

                return;
            }

            mostrarMensaje(
                "Compra actualizada correctamente ✅",
                "success"
            );

        }

        // =====================================
        // LIMPIAR Y VOLVER AL LISTADO
        // =====================================

        limpiarFormularioCompra();

        compraEditandoId = null;

        cancelarCompra();

        await cargarCompras();

    }

    catch (error) {

        console.error(
            "Error guardando compra:",
            error
        );

        mostrarMensaje(
            compraEditandoId
                ? "Error actualizando compra ❌"
                : "Error guardando compra ❌",
            "error"
        );

    }

};


// =============================
// UTILIDADES
// =============================
function formatoMoneda(valor) {
    return new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP"
    }).format(valor || 0);
}


// =============================
// TOAST
// =============================
function mostrarMensaje(msg, tipo = "success") {

    document
        .querySelectorAll(".toast")
        .forEach(t => t.remove());

    const iconos = {

        success: "✅",

        warning: "⚠",

        error: "❌",

        info: "ℹ"

    };

    const tiempos = {

        success: 3000,

        info: 4000,

        warning: 6000,

        error: 8000

    };

    const toast = document.createElement("div");

    toast.className = `toast ${tipo}`;

    toast.innerHTML = `${iconos[tipo] || ""} ${msg}`;

    document.body.appendChild(toast);

    requestAnimationFrame(() => {

        toast.classList.add("show");

    });

    setTimeout(() => {

        toast.classList.remove("show");

        setTimeout(() => toast.remove(), 300);

    }, tiempos[tipo] || 4000);

}

// =====================================
// FILTROS DEL LISTADO
// =====================================

function inicializarFiltrosCompras() {

    const periodo = document.getElementById("filtroPeriodo");

    const proveedor = document.getElementById("filtroProveedor");

    const buscar = document.getElementById("buscarCompra");

    const fechaInicio = document.getElementById("fechaInicio");

    const fechaFin = document.getElementById("fechaFin");

    const limpiar = document.getElementById("btnLimpiarFiltros");

    if (periodo) {

        periodo.addEventListener(
            "change",
            actualizarPeriodo
        );

    }

    if (proveedor) {

        proveedor.addEventListener("change", actualizarConsulta);

    }

    if (buscar) {

        buscar.addEventListener("input", () => {

            clearTimeout(timeoutBusqueda);

            timeoutBusqueda = setTimeout(() => {

                actualizarConsulta();

            }, 400);

        });

    }

    if (fechaInicio) {

        fechaInicio.addEventListener("change", actualizarConsulta);

    }

    if (fechaFin) {

        fechaFin.addEventListener("change", actualizarConsulta);

    }

    if (limpiar) {

        limpiar.addEventListener(
            "click",
            limpiarFiltrosCompras
        );

    }

    actualizarPeriodo();

}

function obtenerFiltros() {

    filtrosCompras.periodo =
        document.getElementById("filtroPeriodo")?.value || "mes_actual";

    filtrosCompras.fecha_inicio =
        document.getElementById("fechaInicio")?.value || "";

    filtrosCompras.fecha_fin =
        document.getElementById("fechaFin")?.value || "";

    filtrosCompras.proveedor_id =
        document.getElementById("filtroProveedor")?.value || "";

    filtrosCompras.buscar =
        document.getElementById("buscarCompra")?.value.trim() || "";

    return { ...filtrosCompras };

}

function actualizarConsulta() {

    const filtros = obtenerFiltros();

    console.log("Filtros activos:", filtros);

    tablaCompras.reiniciarPaginacion();

    cargarCompras(filtros);

}

// =====================================
// UTILIDADES DE FECHAS
// =====================================

function formatearFechaISO(fecha) {

    if (!fecha) {
        return "";
    }

    // =====================================
    // FECHA YA VIENE COMO TEXTO
    // =====================================

    if (typeof fecha === "string") {

        // Ejemplo:
        // "2026-09-05"
        // "2026-09-05 14:30:00"
        // "2026-09-05T14:30:00"

        return fecha.substring(0, 10);

    }

    // =====================================
    // FECHA ES OBJETO DATE
    // =====================================

    if (fecha instanceof Date) {

        if (isNaN(fecha.getTime())) {
            return "";
        }

        return fecha
            .toISOString()
            .split("T")[0];

    }

    // =====================================
    // INTENTAR CONVERTIR OTRO FORMATO
    // =====================================

    const fechaConvertida =
        new Date(fecha);

    if (isNaN(fechaConvertida.getTime())) {
        return "";
    }

    return fechaConvertida
        .toISOString()
        .split("T")[0];

}

function obtenerPrimerDiaMes(fecha) {

    return new Date(
        fecha.getFullYear(),
        fecha.getMonth(),
        1
    );

}

function obtenerPrimerDiaSemana(fecha) {

    const copia = new Date(fecha);

    const dia = copia.getDay();

    const diferencia = dia === 0 ? -6 : 1 - dia;

    copia.setDate(copia.getDate() + diferencia);

    copia.setHours(0, 0, 0, 0);

    return copia;

}

function obtenerUltimoDiaSemana(fecha) {

    const ultimo = obtenerPrimerDiaSemana(fecha);

    ultimo.setDate(ultimo.getDate() + 6);

    return ultimo;

}

function obtenerUltimoDiaMes(fecha) {

    return new Date(
        fecha.getFullYear(),
        fecha.getMonth() + 1,
        0
    );

}

function actualizarPeriodo() {

    const periodo = document.getElementById("filtroPeriodo");

    const fechaInicio = document.getElementById("fechaInicio");

    const fechaFin = document.getElementById("fechaFin");

    const filaFechas = document.getElementById("customDateFilters");

    if (!periodo || !fechaInicio || !fechaFin || !filaFechas) {

        return;

    }

    const opcionSeleccionada =
        periodo.options[periodo.selectedIndex];

    const esPersonalizado =
        opcionSeleccionada.dataset.custom === "true";

    filaFechas.classList.toggle(
        "hidden",
        !esPersonalizado
    );

    fechaInicio.disabled = !esPersonalizado;

    fechaFin.disabled = !esPersonalizado;

    if (esPersonalizado) {

        fechaInicio.value = "";

        fechaFin.value = "";

        return;

    }

    const hoy = new Date();

    let inicio;

    let fin;

    switch (periodo.value) {

        case "hoy":

            inicio = new Date(hoy);

            fin = new Date(hoy);

            break;

        case "ayer":

            inicio = new Date(hoy);

            inicio.setDate(inicio.getDate() - 1);

            fin = new Date(inicio);

            break;

        case "mes_actual":

            inicio = obtenerPrimerDiaMes(hoy);

            fin = obtenerUltimoDiaMes(hoy);

            break;

        case "mes_anterior":

            const anterior = new Date(
                hoy.getFullYear(),
                hoy.getMonth() - 1,
                1
            );

            inicio = obtenerPrimerDiaMes(anterior);

            fin = obtenerUltimoDiaMes(anterior);

            break;

        case "ultimos30":

            fin = new Date(hoy);

            inicio = new Date(hoy);

            inicio.setDate(inicio.getDate() - 29);

            break;

        case "esta_semana":

            inicio = obtenerPrimerDiaSemana(hoy);

            fin = obtenerUltimoDiaSemana(hoy);

            break;

        case "semana_pasada":

            const pasada = obtenerPrimerDiaSemana(hoy);

            pasada.setDate(pasada.getDate() - 7);

            inicio = obtenerPrimerDiaSemana(pasada);

            fin = obtenerUltimoDiaSemana(pasada);

            break;

        default:

            return;

    }

    fechaInicio.value = formatearFechaISO(inicio);

    fechaFin.value = formatearFechaISO(fin);

    actualizarConsulta();

}

function limpiarFiltrosCompras() {

    document.getElementById("filtroPeriodo").value = "mes_actual";

    document.getElementById("filtroProveedor").value = "";

    document.getElementById("buscarCompra").value = "";

    actualizarPeriodo();

}

function inicializarOrdenamiento() {

    document
        .querySelectorAll("th[data-sort]")
        .forEach(th => {

            th.style.cursor = "pointer";

            th.addEventListener("click", () => {

                console.log("CLICK:", th.dataset.sort);

                ordenarPor(th.dataset.sort);

            });

        });

}

// =============================
// CARGAR COMPRAS
// =============================
async function cargarCompras(filtros = null) {

    if (!filtros) {

        filtros = obtenerFiltros();

    }

    console.log("Consultando compras con:", filtros);

    try {

        const params = new URLSearchParams({

            periodo: filtros.periodo,

            fecha_inicio: filtros.fecha_inicio,

            fecha_fin: filtros.fecha_fin,

            proveedor_id: filtros.proveedor_id,

            buscar: filtros.buscar,

            page: tablaCompras.page,

            page_size: tablaCompras.pageSize,

            sort_by: tablaCompras.sortBy,

            sort_order: tablaCompras.sortOrder

        });

        console.log(params.toString());

        const res = await apiFetch(
            `/compras?${params.toString()}`
        );

        if (!res || res.status === "error") {
            mostrarMensaje("Error cargando compras ❌", "error");
            return;
        }

        await cargarKPIs(filtros);

        const tabla = document.getElementById("tablaCompras");

        tabla.innerHTML = "";

        const resultado = res.data || {};

        //console.log("Respuesta backend:", resultado);

        actualizarEstadoPaginacion(resultado);

        const compras = resultado.items || [];

        //console.log("Compras:", compras);

        compras.forEach(c => {

            tabla.innerHTML += `
        <tr onclick="verDetalle(${c.id})" style="cursor:pointer">

            <td>
                ${c.id}
            </td>

            <td>
                ${c.proveedor || ""}
            </td>

            <td>
                ${formatearFecha(c.fecha)}
            </td>

            <td>
                ${formatoMoneda(c.subtotal)}
            </td>

            <td>
                ${formatoMoneda(c.iva_total)}
            </td>

            <td>
                ${formatoMoneda(c.total)}
            </td>

            <td>
                ${c.usuario || ""}
            </td>

            <td>

                <div class="acciones">

                    <button
                        type="button"
                        class="btn-icon btn-edit"
                        title="Editar compra"
                        aria-label="Editar compra"
                        onclick="event.stopPropagation(); editarCompra(${c.id})">

                        ✏️

                    </button>

                </div>

            </td>

        </tr>
        `;

        });

        renderizarPaginacion();

    } catch (error) {
        console.error("Error compras:", error);
        mostrarMensaje("Error cargando compras ❌", "error");
    }
}


async function cargarKPIs(filtros) {

    try {

        const params = new URLSearchParams(filtros);

        const res = await apiFetch(
            `/compras/kpis?${params}`
        );

        if (!res || res.status !== "success") {
            return;
        }

        const kpi = res.data;

        console.log(kpi);

        const compras = document.getElementById("kpiCompras");
        const total = document.getElementById("kpiTotalComprado");
        const iva = document.getElementById("kpiIVA");
        const promedio = document.getElementById("kpiPromedio");

        if (compras)
            compras.textContent = Number(kpi.compras || 0).toLocaleString();

        if (total)
            total.textContent = formatoMoneda(kpi.total);

        if (iva)
            iva.textContent = formatoMoneda(kpi.iva);

        if (promedio)
            promedio.textContent = formatoMoneda(kpi.promedio);

    } catch (e) {

        console.error(
            "Error cargando KPIs",
            e
        );

    }

}


function actualizarEstadoPaginacion(resultado = {}) {

    tablaCompras.actualizarDesdeBackend(resultado);

}


function renderizarPaginacion() {

    tablaCompras.renderizar();

    actualizarIndicadoresOrden();

}

// =============================
window.verDetalle = async function (id) {

    try {

        const res = await apiFetch(`/compras/${id}`);

        if (!res || res.status === "error") {
            mostrarMensaje("Error cargando detalle ❌", "error");
            return;
        }

        const modal = document.getElementById("modalCompra");
        const body = document.getElementById("modalBody");

        body.innerHTML = `

            <table class="table">

                <thead>

                    <tr>

                        <th>Producto</th>

                        <th>Cantidad</th>

                        <th>Precio</th>

                        <th>Subtotal</th>

                    </tr>

                </thead>

                <tbody>

                    ${(res.data || []).map(d => `

                        <tr>

                            <td>
                                ${d.nombre || ""}
                            </td>

                            <td>
                                ${d.cantidad}
                            </td>

                            <td>
                                ${formatoMoneda(
            d.precio_unitario
        )}
                            </td>

                            <td>
                                ${formatoMoneda(
            d.cantidad *
            d.precio_unitario
        )}
                            </td>

                        </tr>

                    `).join("")}

                </tbody>

            </table>
        `;

        modal.classList.remove("hidden");

    } catch (error) {
        console.error("Error detalle:", error);
        mostrarMensaje("Error cargando detalle ❌", "error");
    }
};

// =====================================
// ✏️ EDITAR COMPRA
// =====================================
window.editarCompra = async function (id) {

    try {

        const res = await apiFetch(
            `/compras/${id}/editar`
        );

        if (
            !res ||
            res.status === "error"
        ) {

            mostrarMensaje(
                res?.message ||
                "Error cargando la compra ❌",
                "error"
            );

            return;
        }

        const compra = res.data;

        if (!compra) {

            mostrarMensaje(
                "Compra no encontrada ❌",
                "error"
            );

            return;
        }

        // =================================
        // GUARDAR MODO EDICIÓN
        // =================================

        compraEditandoId = Number(
            compra.id
        );

        // =================================
        // CERRAR MODAL
        // =================================

        const modal =
            document.getElementById(
                "modalCompra"
            );

        if (modal) {

            modal.classList.add(
                "hidden"
            );

        }

        // =================================
        // MOSTRAR FORMULARIO
        // =================================

        document
            .getElementById("compraFormContainer")
            .classList.remove("hidden");

        document
            .getElementById("listContainer")
            .classList.add("hidden");

        document
            .getElementById("formTitle")
            .textContent =
            `✏️ Editar Compra #${compra.id}`;

        const boton =
            document.getElementById(
                "btnGuardarCompra"
            );

        if (boton) {

            boton.textContent =
                "Actualizar Compra";

        }

        // =================================
        // PROVEEDOR
        // =================================

        proveedorSeleccionado = null;

        document
            .getElementById("proveedorId")
            .value =
            compra.proveedor_id || "";

        const proveedor =
            proveedores.find(
                p =>
                    Number(p.id) ===
                    Number(compra.proveedor_id)
            );

        document
            .getElementById("proveedorBusqueda")
            .value =
            proveedor?.nombre || "";

        // =================================
        // FECHA
        // =================================

        document
            .getElementById("fechaCompra")
            .value =
            formatearFechaISO(
                compra.fecha
            );

        // =================================
        // LIMPIAR PRODUCTOS
        // =================================

        document
            .getElementById("productosContainer")
            .innerHTML = "";

        // =================================
        // CARGAR DETALLES
        // =================================

        for (
            const detalle
            of (compra.detalles || [])
        ) {

            agregarProducto();

            const cards =
                document.querySelectorAll(
                    ".producto-card"
                );

            const card =
                cards[cards.length - 1];

            if (!card) continue;

            // -----------------------------
            // PRODUCTO
            // -----------------------------

            card
                .querySelector(".productoId")
                .value =
                detalle.producto_id;

            card
                .querySelector(".productoBusqueda")
                .value =
                detalle.nombre || "";

            // -----------------------------
            // CANTIDAD
            // -----------------------------

            card
                .querySelector(".cantidadProducto")
                .value =
                detalle.cantidad;

            // -----------------------------
            // PRECIO
            // -----------------------------

            card
                .querySelector(".precioProducto")
                .value =
                detalle.precio_unitario;

            // -----------------------------
            // IVA
            // -----------------------------

            const selectIVA =
                card.querySelector(
                    ".tipoIVA"
                );

            if (
                selectIVA &&
                detalle.tipo_iva_id
            ) {

                selectIVA.value =
                    detalle.tipo_iva_id;

            }

            // -----------------------------
            // RECALCULAR
            // -----------------------------

            calcularCard(card);

        }

        actualizarResumenCompra();

    }

    catch (error) {

        console.error(
            "Error editando compra:",
            error
        );

        mostrarMensaje(
            "Error cargando compra ❌",
            "error"
        );

    }

};

window.cerrarModal = function () {
    document.getElementById("modalCompra").classList.add("hidden");
};

document.addEventListener("click", function (e) {

    const modal = document.getElementById("modalCompra");

    if (!modal) return;

    if (e.target === modal) {
        modal.classList.add("hidden");
    }
});

document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
        cerrarModal();
    }
});


// =============================
function formatearFecha(fecha) {

    if (!fecha) return "";

    try {

        return new Intl.DateTimeFormat("es-CO", {
            timeZone: "America/Bogota",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false
        }).format(new Date(fecha));

    } catch (error) {

        console.error("Error formateando fecha:", error);

        return fecha;
    }
}

window.mostrarFormularioCompra = function () {

    compraEditandoId = null;

    document
        .getElementById("compraFormContainer")
        .classList.remove("hidden");

    document
        .getElementById("listContainer")
        .classList.add("hidden");

    document
        .getElementById("formTitle")
        .textContent =
        "🛒 Nueva Compra";

    const boton =
        document.getElementById(
            "btnGuardarCompra"
        );

    if (boton) {

        boton.textContent =
            "Guardar Compra";

    }

    limpiarFormularioCompra();

}

window.cancelarCompra = function () {

    compraEditandoId = null;

    document
        .getElementById("compraFormContainer")
        .classList.add("hidden");

    document
        .getElementById("listContainer")
        .classList.remove("hidden");

}

function limpiarFormularioCompra() {

    document.getElementById("compraForm").reset();

    proveedorSeleccionado = null;

    document.getElementById("proveedorBusqueda").value = "";

    document.getElementById("proveedorId").value = "";

    document.getElementById("productosContainer").innerHTML = "";

    document.getElementById("subtotalCompra").textContent = formatoMoneda(0);

    document.getElementById("ivaCompra").textContent = formatoMoneda(0);

    document.getElementById("totalCompra").textContent = formatoMoneda(0);

    inicializarFechaCompra();

    const boton =
        document.getElementById(
            "btnGuardarCompra"
        );

    if (boton) {

        boton.textContent =
            "Guardar Compra";

    }

}


// =====================================
// EXPORTAR EXCEL
// =====================================

async function exportarComprasExcel() {

    try {

        const filtros = obtenerFiltros();

        const params = new URLSearchParams({

            periodo: filtros.periodo,

            fecha_inicio: filtros.fecha_inicio,

            fecha_fin: filtros.fecha_fin,

            proveedor_id: filtros.proveedor_id,

            buscar: filtros.buscar

        });

        const response = await fetch(

            `${API_URL}/compras/exportar?${params.toString()}`,

            {

                credentials: "include"

            }

        );

        if (response.status === 401 || response.status === 403) {

            localStorage.removeItem("usuario");

            window.location.href = "/pages/login.html";

            return;

        }

        if (!response.ok) {

            throw new Error(
                "No fue posible generar el Excel."
            );

        }

        const blob = await response.blob();

        const url = window.URL.createObjectURL(blob);

        const a = document.createElement("a");

        a.href = url;

        const disposition = response.headers.get("Content-Disposition");

        let fileName = "Compras.xlsx";

        if (disposition) {

            const match = disposition.match(/filename="?([^"]+)"?/);

            if (match) {
                fileName = match[1];
            }

        }

        a.download = fileName;

        document.body.appendChild(a);

        a.click();

        a.remove();

        window.URL.revokeObjectURL(url);

        mostrarMensaje(

            "Reporte exportado correctamente",

            "success"

        );

    }

    catch (error) {

        console.error(error);

        mostrarMensaje(

            "Error exportando el reporte",

            "error"

        );

    }

}