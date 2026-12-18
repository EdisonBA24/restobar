from datetime import datetime
from zoneinfo import ZoneInfo

from config import Config
from database.connection import get_connection

from database.db_objects import (
    PEDIDOS,
    DETALLE_PEDIDOS,
    DETALLE_PEDIDO_CATALOGO_SNAPSHOT,
    PRODUCTOS,
    VENTAS
)


# =====================================================
# LINEAS COMERCIALES DEL DASHBOARD
# =====================================================

LINEAS_DASHBOARD = {

    "DESAYUNOS": "Desayunos",

    "ALMUERZOS": "Almuerzos",

    "COMIDAS_RAPIDAS": "Comidas rápidas",

    "LICORERA": "Licorera / Bebidas"

}


# =====================================================
# FECHA OPERATIVA
# =====================================================

def obtener_fecha_actual():

    return datetime.now(
        ZoneInfo("America/Bogota")
    ).date()


# =====================================================
# CONVERSIONES
# =====================================================

def convertir_float(valor):

    try:

        return float(valor or 0)

    except (TypeError, ValueError):

        return 0.0


def convertir_int(valor):

    try:

        return int(valor or 0)

    except (TypeError, ValueError):

        return 0


# =====================================================
# INDICADORES DE PEDIDOS
# =====================================================

def obtener_indicadores_pedidos(
    cursor,
    placeholder,
    fecha
):

    cursor.execute(

        f"""
        SELECT

            COUNT(*) AS total_pedidos,

            COALESCE(
                SUM(
                    CASE
                        WHEN LOWER(COALESCE(estado, '')) = 'facturado'
                        THEN 1
                        ELSE 0
                    END
                ), 0
            ) AS pedidos_facturados,

            COALESCE(
                SUM(
                    CASE
                        WHEN LOWER(COALESCE(estado, '')) = 'pendiente'
                        THEN 1
                        ELSE 0
                    END
                ), 0
            ) AS pedidos_pendientes,

            COALESCE(
                SUM(
                    CASE
                        WHEN LOWER(COALESCE(estado, '')) = 'pendiente'
                        THEN COALESCE(total, 0)
                        ELSE 0
                    END
                ), 0
            ) AS valor_pendiente

        FROM {PEDIDOS}

        WHERE CAST(fecha AS DATE) = {placeholder}

        """,

        (fecha,)

    )

    row = cursor.fetchone() or (0, 0, 0, 0)

    return {

        "pedidos_dia": convertir_int(row[0]),

        "pedidos_facturados": convertir_int(row[1]),

        "pedidos_pendientes": convertir_int(row[2]),

        "valor_pendiente": convertir_float(row[3])

    }


# =====================================================
# INDICADORES DE VENTAS
# =====================================================

def obtener_indicadores_ventas(
    cursor,
    placeholder,
    fecha
):

    cursor.execute(

        f"""
        SELECT

            COUNT(*) AS cantidad_ventas,

            COALESCE(SUM(total), 0) AS ventas_dia

        FROM {VENTAS}

        WHERE CAST(fecha AS DATE) = {placeholder}

        """,

        (fecha,)

    )

    row = cursor.fetchone() or (0, 0)

    return {

        "cantidad_ventas": convertir_int(row[0]),

        "ventas_dia": convertir_float(row[1])

    }


# =====================================================
# TOP 10 POR LINEA COMERCIAL
# =====================================================

def obtener_top_10_por_linea(
    cursor,
    placeholder,
    fecha
):

    top_por_linea = {

        codigo: []

        for codigo in LINEAS_DASHBOARD

    }

    # -------------------------------------------------
    # IDENTIFICAR LINEA COMERCIAL
    # -------------------------------------------------

    linea_expr = """
        UPPER(
            COALESCE(
                NULLIF(s.linea_codigo, ''),
                NULLIF(p.categoria, ''),
                ''
            )
        )
    """

    # -------------------------------------------------
    # NOMBRE DEL PRODUCTO, MENU O COMBO
    # -------------------------------------------------

    nombre_expr = """
        COALESCE(
            NULLIF(s.nombre_item, ''),
            NULLIF(pr.nombre, ''),
            NULLIF(dp.tipo_item, ''),
            'Artículo'
        )
    """

    # -------------------------------------------------
    # TIPO DE ARTICULO COMERCIAL
    # -------------------------------------------------

    tipo_expr = """
        UPPER(
            COALESCE(
                NULLIF(s.tipo_item_catalogo, ''),
                NULLIF(dp.tipo_item, ''),
                'PRODUCTO'
            )
        )
    """

    codigos = list(
        LINEAS_DASHBOARD.keys()
    )

    placeholders_lineas = ", ".join(
        [placeholder] * len(codigos)
    )

    # -------------------------------------------------
    # CONSULTA DE PEDIDOS
    # -------------------------------------------------

    cursor.execute(

        f"""
        SELECT

            {linea_expr} AS linea_codigo,

            {nombre_expr} AS item,

            {tipo_expr} AS tipo_item,

            s.catalogo_item_id,

            dp.producto_id,

            COALESCE(
                SUM(dp.cantidad), 0
            ) AS cantidad,

            COUNT(DISTINCT p.id) AS pedidos,

            COALESCE(
                SUM(dp.cantidad * dp.precio), 0
            ) AS valor_pedido

        FROM {PEDIDOS} p

        INNER JOIN {DETALLE_PEDIDOS} dp

            ON dp.pedido_id = p.id

        LEFT JOIN {DETALLE_PEDIDO_CATALOGO_SNAPSHOT} s

            ON s.detalle_pedido_id = dp.id

        LEFT JOIN {PRODUCTOS} pr

            ON pr.id = dp.producto_id

        WHERE CAST(p.fecha AS DATE) = {placeholder}

            AND {linea_expr} IN (
                {placeholders_lineas}
            )

        GROUP BY

            {linea_expr},

            {nombre_expr},

            {tipo_expr},

            s.catalogo_item_id,

            dp.producto_id

        ORDER BY

            cantidad DESC,

            pedidos DESC,

            valor_pedido DESC

        """,

        tuple([fecha] + codigos)

    )

    top_global = []

    for row in cursor.fetchall():

        (
            linea_codigo,
            nombre,
            tipo_item,
            catalogo_item_id,
            producto_id,
            cantidad,
            cantidad_pedidos,
            valor_pedido

        ) = row

        codigo = str(
            linea_codigo or ""
        ).strip().upper()

        if codigo not in top_por_linea:

            continue

        item = {

            "producto": str(
                nombre or "Artículo"
            ),

            "tipo_item": str(
                tipo_item or "PRODUCTO"
            ).upper(),

            "cantidad": convertir_float(
                cantidad
            ),

            "pedidos": convertir_int(
                cantidad_pedidos
            ),

            "valor_pedido": convertir_float(
                valor_pedido
            ),

            "catalogo_item_id": catalogo_item_id,

            "producto_id": producto_id

        }

        top_por_linea[codigo].append(item)

        top_global.append(item)

    # -------------------------------------------------
    # MAXIMO 10 POR LINEA
    # -------------------------------------------------

    for codigo in top_por_linea:

        top_por_linea[codigo] = (
            top_por_linea[codigo][:10]
        )

    # -------------------------------------------------
    # TOP GENERAL COMPATIBLE CON VERSION ANTERIOR
    # -------------------------------------------------

    top_global.sort(

        key=lambda item: (

            item["cantidad"],

            item["pedidos"],

            item["valor_pedido"]

        ),

        reverse=True

    )

    return top_por_linea, top_global[:10]


# =====================================================
# DASHBOARD PRINCIPAL
# =====================================================

def get_dashboard():

    conn = get_connection()

    cursor = conn.cursor()

    try:

        is_postgres = (
            str(
                getattr(
                    Config,
                    "DB_ENGINE",
                    "sqlserver"
                )
            ).strip().lower() == "postgres"
        )

        placeholder = (
            "%s" if is_postgres else "?"
        )

        # Usar hora de Colombia durante las consultas
        # de fecha del dashboard en PostgreSQL.
        if is_postgres:

            cursor.execute(
                "SET TIME ZONE 'America/Bogota'"
            )

        fecha = obtener_fecha_actual()

        # =============================================
        # PEDIDOS
        # =============================================

        pedidos = obtener_indicadores_pedidos(

            cursor,

            placeholder,

            fecha

        )

        # =============================================
        # VENTAS
        # =============================================

        ventas = obtener_indicadores_ventas(

            cursor,

            placeholder,

            fecha

        )

        # =============================================
        # TOP 10
        # =============================================

        top_por_linea, top_global = (
            obtener_top_10_por_linea(

                cursor,

                placeholder,

                fecha

            )
        )

        # =============================================
        # PORCENTAJE DE FACTURACION
        # =============================================

        total_pedidos = pedidos["pedidos_dia"]

        facturados = pedidos["pedidos_facturados"]

        porcentaje = (

            round(
                (facturados / total_pedidos) * 100,
                1
            )

            if total_pedidos

            else 0

        )

        # =============================================
        # RESPUESTA
        # =============================================

        return {

            "fecha": fecha.isoformat(),

            **pedidos,

            **ventas,

            "porcentaje_facturacion": porcentaje,

            "top_por_linea": top_por_linea,

            # Compatibilidad con versiones anteriores.

            "top_productos": top_global

        }

    except Exception as e:

        print(
            "ERROR DASHBOARD:",
            e
        )

        raise

    finally:

        conn.close()