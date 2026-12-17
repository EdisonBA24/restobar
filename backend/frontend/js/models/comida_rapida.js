/**
 * ===========================================================
 * MODELO INDEPENDIENTE DE COMIDAS RAPIDAS
 * ===========================================================
 */

export class ComidaRapida {

    constructor(data = {}) {

        this.id = data.id || ComidaRapida.generarId();

        this.catalogoItemId = data.catalogoItemId ?? null;

        this.codigoCatalogo = data.codigoCatalogo ?? null;

        this.lineaCodigo =
            data.lineaCodigo || "COMIDAS_RAPIDAS";

        this.tipoCatalogo = String(
            data.tipoCatalogo || ""
        ).toUpperCase();

        this.nombre =
            data.nombre || "Artículo de comida rápida";

        this.imagenUrl = data.imagenUrl || null;

        this.precioBase = Number(
            data.precioBase || 0
        );

        this.precio = Number(
            data.precio || this.precioBase || 0
        );

        this.cantidad = Math.max(
            1,
            Number.parseInt(data.cantidad || 1, 10)
        );

        this.configuracionMenu = data.configuracionMenu
            ? { ...data.configuracionMenu }
            : null;

        this.categoriasMenu = (
            data.categoriasMenu || []
        ).map(categoria => ({

            ...categoria,

            productos: (categoria.productos || []).map(
                producto => ({ ...producto })
            )

        }));

        this.componentesSeleccionados = (
            data.componentesSeleccionados || []
        ).map(componente => ({ ...componente }));

        this.observaciones = String(
            data.observaciones || ""
        );

    }

    static generarId() {

        if (
            window.crypto &&
            typeof window.crypto.randomUUID === "function"
        ) {

            return window.crypto.randomUUID();

        }

        return `CR-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 10)}`;

    }

    /**
     * Precio unitario:
     * Precio base + recargos de componentes.
     */

    calcularPrecio() {

        const adicionales =
            this.componentesSeleccionados.reduce(
                (total, componente) => {

                    return total +
                        Number(
                            componente.precio_adicional_unitario || 0
                        ) *
                        Number(componente.cantidad || 1);

                },
                0
            );

        this.precio = Number(
            (this.precioBase + adicionales).toFixed(2)
        );

        return this.precio;

    }

    /**
     * Subtotal de la línea:
     * Precio unitario x cantidad.
     */

    subtotal() {

        return Number(
            (
                this.calcularPrecio() *
                this.cantidad
            ).toFixed(2)
        );

    }

    duplicar() {

        return new ComidaRapida({

            ...this,

            id: ComidaRapida.generarId(),

            configuracionMenu: this.configuracionMenu
                ? { ...this.configuracionMenu }
                : null,

            categoriasMenu: this.categoriasMenu,

            componentesSeleccionados:
                this.componentesSeleccionados

        });

    }

}


/**
 * ===========================================================
 * MODELO DEL PEDIDO DE COMIDAS RAPIDAS
 * ===========================================================
 */

export class PedidoComidasRapidas {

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