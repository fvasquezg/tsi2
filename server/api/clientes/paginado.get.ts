import { requireEmpleadoSession } from '../../utils/requireEmpleadoSession'

const CLIENTES_POR_PAGINA = 20

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const query = getQuery(event)
    const paginaSolicitada = Number(query.pagina ?? 1)
    const busqueda = query.busqueda ?? ''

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

    const terminos = busqueda.trim().split(/\s+/).filter(Boolean)
    const where = terminos.length
        ? {
            AND: terminos.map(termino => ({
                OR: [
                    { nombres: { contains: termino } },
                    { ap_paterno: { contains: termino } },
                    { ap_materno: { contains: termino } },
                    { correo: { contains: termino } },
                    { fono: { contains: termino } }
                ]
            }))
        }
        : {}

    const total = await prisma.cliente.count({ where })
    const totalPaginas = Math.ceil(total / CLIENTES_POR_PAGINA)
    const pagina = Math.min(paginaSolicitada, Math.max(totalPaginas, 1))
    const clientes = await prisma.cliente.findMany({
        where,
        orderBy: { id_cliente: 'asc' },
        skip: (pagina - 1) * CLIENTES_POR_PAGINA,
        take: CLIENTES_POR_PAGINA,
        select: {
            id_cliente: true,
            correo: true,
            nombres: true,
            ap_paterno: true,
            ap_materno: true,
            direccion: true,
            cod_comuna: true,
            fono: true,
            activa: true,
            comuna: { select: { nom_comuna: true } },
            _count: { select: { ventas: true } }
        }
    })

    return { clientes, total, pagina, porPagina: CLIENTES_POR_PAGINA, totalPaginas }
})
