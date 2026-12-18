import { apiFetch } from "./api.js";


/* =====================================================
   CONFIGURACIÓN
===================================================== */

const LINEAS = [

    {
        codigo: "DESAYUNOS",
        nombre: "Desayunos"
    },

    {
        codigo: "ALMUERZOS",
        nombre: "Almuerzos"
    },

    {
        codigo: "COMIDAS_RAPIDAS",
        nombre: "Comidas rápidas"
    },

    {
        codigo: "LICORERA",
        nombre: "Licorera / Bebidas"
    }

];


let dashboardData = null;

let lineaActiva = "DESAYUNOS";


/* =====================================================
   UTILIDADES
===================================================== */

function obtenerElemento(id) {

    return document.getElementById(id);

}


function establecerTexto(id, valor) {

    const elemento = obtenerElemento(id);

    if (elemento) {

        elemento.textContent = valor ?? "";

    }

}


function formatoMoneda(valor) {

    return new Intl.NumberFormat(

        "es-CO",

        {

            style: "currency",

            currency: "COP",

            maximumFractionDigits: 0

        }

    ).format(Number(valor || 0));

}


function formatoCantidad(valor) {

    return new Intl.NumberFormat(

        "es-CO",

        {

            maximumFractionDigits: 2

        }

    ).format(Number(valor || 0));

}


function formatoFecha(fecha) {

    if (!fecha) return "";

    const [anio, mes, dia] = fecha
        .split("-")
        .map(Number);

    const fechaLocal = new Date(
        anio,
        mes - 1,
        dia
    );

    return new Intl.DateTimeFormat(
        "es-CO",
        {

            weekday: "long",

            year: "numeric",

            month: "long",

            day: "numeric"

        }

    ).format(fechaLocal);

}


function obtenerNombreTipo(tipo) {

    const tipos = {

        PRODUCTO: "Producto",

        MENU: "Menú",

        COMBO: "Combo",

        ALMUERZO: "Menú",

        DESAYUNO: "Menú",

        COMIDA_RAPIDA: "Menú",

        MENU_EJECUTIVO: "Menú",

        MENU_PREMIUM: "Menú",

        MENU_ESPECIAL: "Menú"

    };

    const normalizado = String(
        tipo || "PRODUCTO"
    ).toUpperCase();

    return tipos[normalizado] || "Producto";

}


/* =====================================================
   ACTUALIZAR INDICADORES
===================================================== */

function actualizarIndicadores(data) {

    // =============================================
    // PEDIDOS
    // =============================================

    establecerTexto(

        "pedidosDia",

        formatoCantidad(data.pedidos_dia)

    );

    establecerTexto(

        "pedidosFacturados",

        formatoCantidad(data.pedidos_facturados)

    );

    establecerTexto(

        "pedidosPendientes",

        formatoCantidad(data.pedidos_pendientes)

    );

    // =============================================
    // VENTAS
    // =============================================

    establecerTexto(

        "cantidadVentas",

        formatoCantidad(data.cantidad_ventas)

    );

    establecerTexto(

        "ventas",

        formatoMoneda(data.ventas_dia)

    );

    // =============================================
    // VALOR PENDIENTE
    // =============================================

    establecerTexto(

        "valorPendiente",

        formatoMoneda(data.valor_pendiente)

    );

    // =============================================
    // PORCENTAJE FACTURACIÓN
    // =============================================

    const porcentaje = Math.min(

        100,

        Math.max(
            0,
            Number(data.porcentaje_facturacion || 0)
        )

    );

    establecerTexto(

        "porcentajeFacturacion",

        `${porcentaje.toFixed(1)}%`

    );

    const barra = obtenerElemento(
        "barraFacturacion"
    );

    if (barra) {

        barra.style.width = `${porcentaje}%`;

    }

    establecerTexto(

        "detalleFacturacion",

        `${formatoCantidad(data.pedidos_facturados)} de ${formatoCantidad(data.pedidos_dia)} pedidos facturados`

    );

}


/* =====================================================
   PESTAÑAS DEL TOP 10
===================================================== */

function registrarEventosTop() {

    const contenedor = obtenerElemento(
        "topTabs"
    );

    if (!contenedor) return;

    contenedor.addEventListener(
        "click",
        event => {

            const boton = event.target.closest(
                "[data-linea]"
            );

            if (!boton) return;

            lineaActiva = boton.dataset.linea;

            document.querySelectorAll(
                "#topTabs [data-linea]"
            ).forEach(tab => {

                tab.classList.toggle(

                    "active",

                    tab.dataset.linea === lineaActiva

                );

            });

            renderTop10();

        }
    );

}


/* =====================================================
   ACTUALIZAR TABLA TOP 10
===================================================== */

function renderTop10() {

    if (!dashboardData) return;

    const tabla = obtenerElemento(
        "topProductos"
    );

    if (!tabla) return;

    const resultados = (
        dashboardData.top_por_linea || {}
    )[lineaActiva] || [];

    const linea = LINEAS.find(
        item => item.codigo === lineaActiva
    );

    establecerTexto(

        "topLineaTitulo",

        linea?.nombre || "Productos"

    );

    establecerTexto(

        "topLineaDescripcion",

        "Productos, menús y combos más pedidos durante el día."

    );

    tabla.innerHTML = "";

    if (!resultados.length) {

        const fila = document.createElement("tr");

        const celda = document.createElement("td");

        celda.colSpan = 6;

        celda.className = "dashboard-empty";

        celda.textContent =
            "No hay pedidos registrados para esta línea durante el día.";

        fila.appendChild(celda);

        tabla.appendChild(fila);

        return;

    }

    resultados.forEach((item, indice) => {

        const fila = document.createElement("tr");

        const valores = [

            indice + 1,

            item.producto,

            obtenerNombreTipo(item.tipo_item),

            formatoCantidad(item.cantidad),

            formatoCantidad(item.pedidos),

            formatoMoneda(item.valor_pedido)

        ];

        valores.forEach((valor, columna) => {

            const celda = document.createElement("td");

            celda.textContent = valor;

            if (columna === 1) {

                celda.className =
                    "dashboard-product-name";

            }

            if (columna === 0) {

                celda.className =
                    "dashboard-ranking";

            }

            fila.appendChild(celda);

        });

        tabla.appendChild(fila);

    });

}


/* =====================================================
   FECHA DEL DASHBOARD
===================================================== */

function actualizarFecha(fecha) {

    establecerTexto(

        "fechaDashboard",

        formatoFecha(fecha)

    );

}


/* =====================================================
   CARGAR DASHBOARD
===================================================== */

async function cargarDashboard() {

    const boton = obtenerElemento(
        "btnActualizarDashboard"
    );

    const estado = obtenerElemento(
        "dashboardEstado"
    );

    if (boton) {

        boton.disabled = true;

        boton.textContent = "Actualizando...";

    }

    if (estado) {

        estado.textContent =
            "Consultando información del día...";

        estado.classList.remove("hidden");

    }

    try {

        const respuesta = await apiFetch(
            "/dashboard"
        );

        if (
            !respuesta ||
            respuesta.status !== "success"
        ) {

            throw new Error(
                respuesta?.message ||
                "No fue posible consultar el dashboard."
            );

        }

        dashboardData = respuesta.data || {};

        actualizarFecha(
            dashboardData.fecha
        );

        actualizarIndicadores(
            dashboardData
        );

        renderTop10();

        if (estado) {

            estado.textContent =
                "Información actualizada correctamente.";

            estado.classList.add("dashboard-success");

        }

    } catch (error) {

        console.error(
            "ERROR DASHBOARD:",
            error
        );

        if (estado) {

            estado.textContent =
                error.message ||
                "Error consultando la información del dashboard.";

            estado.classList.add("dashboard-error");

            estado.classList.remove("hidden");

        }

    } finally {

        if (boton) {

            boton.disabled = false;

            boton.textContent = "↻ Actualizar";

        }

    }

}


/* =====================================================
   INICIALIZACIÓN
===================================================== */

document.addEventListener(
    "DOMContentLoaded",
    () => {

        registrarEventosTop();

        const boton = obtenerElemento(
            "btnActualizarDashboard"
        );

        boton?.addEventListener(
            "click",
            cargarDashboard
        );

        cargarDashboard();

    }
);