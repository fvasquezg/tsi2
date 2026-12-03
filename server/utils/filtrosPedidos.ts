import type { Prisma } from '../../generated/prisma/client'

type QueryFiltrosPedidos = {
    busqueda?: unknown
    estado?: unknown
    fechaDesde?: unknown
    fechaHasta?: unknown
}

function parsearFecha(value: unknown, nombre: string): { fecha?: Date; texto?: string } {
    if (value === undefined || value === '') return {}

    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw createError({ statusCode: 400, message: `La fecha ${nombre} no es válida.` })
    }

    const fecha = new Date(`${value}T00:00:00.000Z`)
    if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== value) {
        throw createError({ statusCode: 400, message: `La fecha ${nombre} no es válida.` })
    }

    return { fecha, texto: value }
}

export function validarFiltrosPedidos(query: QueryFiltrosPedidos) {
    const busqueda = query.busqueda ?? ''
    const estadoRaw = query.estado

    if (typeof busqueda !== 'string' || busqueda.length > 100) {
        throw createError({ statusCode: 400, message: 'El texto de búsqueda no es válido.' })
    }

    const estado = estadoRaw === undefined || estadoRaw === '' ? null : Number(estadoRaw)
    if (
        (estadoRaw !== undefined && estadoRaw !== '' && typeof estadoRaw !== 'string')
        || (estado !== null && (!Number.isSafeInteger(estado) || estado < 1 || estado > 5))
    ) {
        throw createError({ statusCode: 400, message: 'El estado seleccionado no es válido.' })
    }

    const desde = parsearFecha(query.fechaDesde, 'desde')
    const hasta = parsearFecha(query.fechaHasta, 'hasta')
    if (desde.fecha && hasta.fecha && desde.fecha > hasta.fecha) {
        throw createError({ statusCode: 400, message: 'El rango de fechas no es válido.' })
    }

    const terminos = busqueda.trim().split(/\s+/).filter(Boolean)
    const where: Prisma.VentaWhereInput = {
        ...(estado !== null ? { estado } : { estado: { not: 5 } }),
        ...(desde.fecha || hasta.fecha
            ? {
                fecha: {
                    ...(desde.fecha ? { gte: desde.fecha } : {}),
                    ...(hasta.fecha ? { lte: hasta.fecha } : {})
                }
            }
            : {}),
        ...(terminos.length
            ? {
                AND: terminos.map(termino => ({
                    OR: [
                        ...(/^\d+$/.test(termino) && Number.isSafeInteger(Number(termino))
                            ? [{ cod_venta: Number(termino) }]
                            : []),
                        { cliente: { is: { nombres: { contains: termino } } } },
                        { cliente: { is: { ap_paterno: { contains: termino } } } },
                        { cliente: { is: { ap_materno: { contains: termino } } } },
                        { cliente: { is: { correo: { contains: termino } } } }
                    ]
                }))
            }
            : {})
    }

    return {
        where,
        busqueda,
        estado,
        fechaDesde: desde.fecha,
        fechaHasta: hasta.fecha,
        textoDesde: desde.texto,
        textoHasta: hasta.texto
    }
}
