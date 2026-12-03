import { prisma } from './prisma'

type RangoInforme = {
    fechaDesde?: Date
    fechaHasta?: Date
    textoDesde?: string
    textoHasta?: string
}

export function validarRangoInforme(fechaDesde: unknown, fechaHasta: unknown): RangoInforme {
    function parsearFecha(valor: unknown, nombre: string): { fecha?: Date; texto?: string } {
        if (valor === undefined || valor === '') return {}
        if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
            throw createError({ statusCode: 400, message: `La fecha ${nombre} no es válida.` })
        }

        const fecha = new Date(`${valor}T00:00:00.000Z`)
        if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) {
            throw createError({ statusCode: 400, message: `La fecha ${nombre} no es válida.` })
        }

        return { fecha, texto: valor }
    }

    const desde = parsearFecha(fechaDesde, 'desde')
    const hasta = parsearFecha(fechaHasta, 'hasta')
    if (desde.fecha && hasta.fecha && desde.fecha > hasta.fecha) {
        throw createError({ statusCode: 400, message: 'El rango de fechas no es válido.' })
    }

    return {
        fechaDesde: desde.fecha,
        fechaHasta: hasta.fecha,
        textoDesde: desde.texto,
        textoHasta: hasta.texto
    }
}

function filtroFecha(rango: RangoInforme) {
    return rango.fechaDesde || rango.fechaHasta
        ? {
            fecha: {
                ...(rango.fechaDesde ? { gte: rango.fechaDesde } : {}),
                ...(rango.fechaHasta ? { lte: rango.fechaHasta } : {})
            }
        }
        : {}
}

export function textoPeriodoInforme(rango: RangoInforme): string {
    if (rango.textoDesde && rango.textoHasta) {
        return `Período: ${rango.textoDesde} al ${rango.textoHasta}`
    }
    if (rango.textoDesde) return `Desde: ${rango.textoDesde}`
    if (rango.textoHasta) return `Hasta: ${rango.textoHasta}`
    return 'Período: todos los registros'
}

export function estadoVentaTexto(estado: number): string {
    return ({
        1: 'Preparando',
        2: 'En reparto',
        3: 'Entregado',
        4: 'Devuelto'
    } as Record<number, string>)[estado] ?? 'Desconocido'
}

export function metodoPagoTexto(metodo: number): string {
    return ({
        1: 'Débito',
        2: 'Crédito',
        3: 'Transferencia',
        4: 'Efectivo'
    } as Record<number, string>)[metodo] ?? 'No especificado'
}

export function formatoMonedaInforme(valor: number): string {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        maximumFractionDigits: 0
    }).format(valor).replace(/\u00a0/g, ' ')
}

function fechaTexto(fecha: Date): string {
    return fecha.toISOString().slice(0, 10)
}

export async function obtenerInformeVentas(rango: RangoInforme) {
    const ventas = await prisma.venta.findMany({
        where: filtroFecha(rango),
        orderBy: [{ fecha: 'desc' }, { cod_venta: 'desc' }],
        select: {
            cod_venta: true,
            fecha: true,
            total: true,
            estado: true,
            metodo_pago: true,
            cliente: {
                select: {
                    nombres: true,
                    ap_paterno: true,
                    ap_materno: true
                }
            }
        }
    })

    const resumen = ventas.reduce((total, venta) => {
        total.montoTotal += venta.total
        if (venta.estado === 4) {
            total.pedidosDevueltos++
        } else {
            total.montoNoDevuelto += venta.total
        }
        return total
    }, {
        cantidadPedidos: 0,
        pedidosDevueltos: 0,
        montoTotal: 0,
        montoNoDevuelto: 0
    })
    resumen.cantidadPedidos = ventas.length

    return {
        ventas: ventas.map(venta => ({
            ...venta,
            fecha: fechaTexto(venta.fecha),
            nombreCliente: [
                venta.cliente.nombres,
                venta.cliente.ap_paterno,
                venta.cliente.ap_materno
            ].join(' '),
            estadoTexto: estadoVentaTexto(venta.estado),
            metodoPagoTexto: metodoPagoTexto(venta.metodo_pago)
        })),
        resumen
    }
}

export async function obtenerInformePedidos(rango: RangoInforme) {
    const pedidos = await prisma.venta.findMany({
        where: filtroFecha(rango),
        orderBy: [{ fecha: 'desc' }, { cod_venta: 'desc' }],
        select: {
            cod_venta: true,
            fecha: true,
            total: true,
            estado: true,
            tipo_entrega: true,
            cliente: {
                select: {
                    nombres: true,
                    ap_paterno: true,
                    ap_materno: true,
                    fono: true
                }
            },
            envio: {
                select: {
                    direccion_venta: true,
                    comuna: { select: { nom_comuna: true } }
                }
            },
            _count: { select: { detalles: true } }
        }
    })

    return {
        pedidos: pedidos.map(pedido => ({
            ...pedido,
            fecha: fechaTexto(pedido.fecha),
            nombreCliente: [
                pedido.cliente.nombres,
                pedido.cliente.ap_paterno,
                pedido.cliente.ap_materno
            ].join(' '),
            estadoTexto: estadoVentaTexto(pedido.estado),
            tipoEntregaTexto: pedido.tipo_entrega === 1 ? 'Despacho' : 'Retiro en tienda',
            direccionDespacho: pedido.envio
                ? `${pedido.envio.direccion_venta}, ${pedido.envio.comuna.nom_comuna}`
                : 'Retiro en tienda'
        }))
    }
}

export async function obtenerInformeStock() {
    const productos = await prisma.producto.findMany({
        orderBy: [{ activo: 'desc' }, { nom_producto: 'asc' }],
        select: {
            cod_producto: true,
            nom_producto: true,
            stock: true,
            stock_critico: true,
            activo: true,
            marca: { select: { nom_marca: true } },
            categorias: {
                select: {
                    categoria: { select: { nom_categoria: true } }
                }
            }
        }
    })

    const resultado = productos.map(producto => ({
        cod_producto: producto.cod_producto,
        nom_producto: producto.nom_producto,
        stock: producto.stock,
        stock_critico: producto.stock_critico,
        activo: producto.activo,
        marca: producto.marca.nom_marca,
        categorias: producto.categorias.map(item => item.categoria.nom_categoria).join(', ') || 'Sin categoría',
        estadoStock: producto.stock <= 0
            ? 'Sin stock'
            : producto.stock <= producto.stock_critico
                ? 'Bajo stock crítico'
                : 'Disponible'
    }))

    return {
        productos: resultado,
        resumen: {
            totalProductos: resultado.length,
            sinStock: resultado.filter(producto => producto.stock <= 0).length,
            bajoStock: resultado.filter(producto => producto.stock > 0 && producto.stock <= producto.stock_critico).length,
            disponibles: resultado.filter(producto => producto.stock > producto.stock_critico).length,
            inactivos: resultado.filter(producto => !producto.activo).length
        }
    }
}
