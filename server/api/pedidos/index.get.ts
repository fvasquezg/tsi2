import { requireEmpleadoSession } from '../../utils/requireEmpleadoSession'

const PEDIDOS_POR_PAGINA = 20

function parseFecha(value: unknown, nombre: string): Date | undefined {
    if (value === undefined || value === '') return undefined

    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw createError({ statusCode: 400, message: `La fecha ${nombre} no es válida.` })
    }

    const fecha = new Date(`${value}T00:00:00.000Z`)
    if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== value) {
        throw createError({ statusCode: 400, message: `La fecha ${nombre} no es válida.` })
    }

    return fecha
}

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const query = getQuery(event)
    const paginaSolicitada = Number(query.pagina ?? 1)
    const busqueda = query.busqueda ?? ''
    const estadoRaw = query.estado
    const estado = estadoRaw === undefined || estadoRaw === '' ? null : Number(estadoRaw)
    const fechaDesde = parseFecha(query.fechaDesde, 'desde')
    const fechaHasta = parseFecha(query.fechaHasta, 'hasta')

    if (
        typeof query.pagina === 'object'
        || !Number.isSafeInteger(paginaSolicitada)
        || paginaSolicitada < 1
    ) {
        throw createError({ statusCode: 400, message: 'El número de página no es válido.' })
    }
    if (typeof busqueda !== 'string' || busqueda.length > 100) {
        throw createError({ statusCode: 400, message: 'El texto de búsqueda no es válido.' })
    }
    if (
        typeof estadoRaw === 'object'
        || (estado !== null && (!Number.isSafeInteger(estado) || estado < 1 || estado > 4))
    ) {
        throw createError({ statusCode: 400, message: 'El estado seleccionado no es válido.' })
    }
    if (fechaDesde && fechaHasta && fechaDesde > fechaHasta) {
        throw createError({ statusCode: 400, message: 'El rango de fechas no es válido.' })
    }

    const terminos = busqueda.trim().split(/\s+/).filter(Boolean)
    const where = {
        ...(estado !== null ? { estado } : {}),
        ...(fechaDesde || fechaHasta
            ? {
                fecha: {
                    ...(fechaDesde ? { gte: fechaDesde } : {}),
                    ...(fechaHasta ? { lte: fechaHasta } : {})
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

    const total = await prisma.venta.count({ where })
    const totalPaginas = Math.ceil(total / PEDIDOS_POR_PAGINA)
    const pagina = Math.min(paginaSolicitada, Math.max(totalPaginas, 1))
    const pedidos = await prisma.venta.findMany({
        where,
        orderBy: [{ fecha: 'desc' }, { cod_venta: 'desc' }],
        skip: (pagina - 1) * PEDIDOS_POR_PAGINA,
        take: PEDIDOS_POR_PAGINA,
        select: {
            cod_venta: true,
            fecha: true,
            total: true,
            estado: true,
            tipo_entrega: true,
            cliente: {
                select: {
                    id_cliente: true,
                    nombres: true,
                    ap_paterno: true,
                    ap_materno: true,
                    correo: true
                }
            },
            envio: {
                select: {
                    direccion_venta: true,
                    costo_envio: true,
                    comuna: { select: { nom_comuna: true } }
                }
            },
            _count: { select: { detalles: true } }
        }
    })

    return { pedidos, total, pagina, porPagina: PEDIDOS_POR_PAGINA, totalPaginas }
})
