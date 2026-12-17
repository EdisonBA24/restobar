/**
 * ===========================================================
 * MODELO INDEPENDIENTE DE LICORERA
 * ===========================================================
 *
 * Trabaja exclusivamente con artículos PRODUCTO
 * del Catálogo Comercial.
 *
 * No contiene lógica de menús, combos ni recetas.
 */

export class Licorera {

    constructor(data = {}) {

        this.id = data.id || Licorera.generarId();

        // =====================================
        // CATÁLOGO COMERCIAL
        // =====================================

        this.catalogoItemId = data.catalogoItemId ?? null;

        this.codigoCatalogo = data.codigoCatalogo ?? null;

        this.lineaCodigo = data.lineaCodigo || "LICORERA";

        this.tipoCatalogo = String(
            data.tipoCatalogo || "PRODUCTO"
        ).trim().toUpperCase();

        // =====================================
        // INFORMACIÓN DEL PRODUCTO
        // =====================================

        this.nombre = data.nombre || "Producto de Licorera";

        this.categoriaNombre = data.categoriaNombre || "";

        this.imagenUrl = data.imagenUrl || null;

        this.descripcion = data.descripcion || "";

        // =====================================
        // PRECIO Y CANTIDAD
        // =====================================

        this.precioBase = Number(data.precioBase || 0);

        this.precio = Number(
            data.precio ?? this.precioBase
        );

        this.cantidad = Math.max(
            1,
            Number.parseInt(data.cantidad || 1, 10)
        );

        this.precioDisponible = Boolean(
            data.precioDisponible ?? (this.precioBase > 0)
        );

        // =====================================
        // OBSERVACIONES
        // =====================================

        this.observaciones = String(
            data.observaciones || ""
        );

    }


    /**
     * GENERAR IDENTIFICADOR LOCAL
     */

    static generarId() {

        if (
            window.crypto &&
            typeof window.crypto.randomUUID === "function"
        ) {

            return window.crypto.randomUUID();

        }

        return `LIC-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 10)}`;

    }


    /**
     * ACTUALIZAR PRECIO
     */

    actualizarPrecio(precio) {

        const valor = Number(precio);

        const disponible = (
            precio !== null &&
            precio !== undefined &&
            Number.isFinite(valor) &&
            valor > 0
        );

        this.precioDisponible = disponible;

        if (disponible) {

            this.precioBase = valor;

            this.precio = valor;

        } else {

            this.precioBase = 0;

            this.precio = 0;

        }

        return disponible;

    }


    /**
     * PRECIO UNITARIO
     */

    calcularPrecio() {

        this.precio = this.precioDisponible
            ? Number(this.precioBase)
            : 0;

        return this.precio;

    }


    /**
     * SUBTOTAL
     */

    subtotal() {

        return Number(
            (
                this.calcularPrecio() *
                this.cantidad
            ).toFixed(2)
        );

    }


    /**
     * DUPLICAR PRODUCTO
     */

    duplicar() {

        return new Licorera({

            ...this,

            id: Licorera.generarId(),

            cantidad: 1

        });

    }

}


/**
 * ===========================================================
 * MODELO DEL PEDIDO DE LICORERA
 * ===========================================================
 */

export class PedidoLicorera {

    constructor() {

        this.items = [];

    }


    agregar(item) {

        this.items.push(item);

    }


    eliminar(id) {

        this.items = this.items.filter(
            item => item.id !== id
        );

    }


    buscar(id) {

        return this.items.find(
            item => item.id === id
        ) || null;

    }


    getCantidadUnidades() {

        return this.items.reduce(

            (total, item) =>

                total + Number(item.cantidad || 1),

            0

        );

    }


    getTotal() {

        return this.items.reduce(

            (total, item) =>

                total + item.subtotal(),

            0

        );

    }


    limpiar() {

        this.items = [];

    }

}