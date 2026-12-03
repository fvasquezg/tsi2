const CUPONES_POR_PAGINA = 20
import { requireAdminSession } from '../../utils/requireAdminSession'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const query = getQuery(event)
    const paginaSolicitada = Number(query.pagina ?? 1)
    const busqueda = query.busqueda ?? ''

    if (
        typeof query.pagina === 'object'
        || !Number.isSafeInteger(paginaSolicitada)
        || paginaSolicitada < 1
    ) {
        throw createError({ statusCode: 400, message: 'El número de página no es válido' })
    }

    if (typeof busqueda !== 'string') {
        throw createError({ statusCode: 400, message: 'El texto de búsqueda no es válido' })
    }

    const texto = busqueda.trim()
    const where = texto ? { codigo: { contains: texto } } : {}
    const total = await prisma.cupon.count({ where })
    const totalPaginas = Math.ceil(total / CUPONES_POR_PAGINA)
    const pagina = Math.min(paginaSolicitada, Math.max(totalPaginas, 1))
    const cupones = await prisma.cupon.findMany({
        where,
        orderBy: { codigo: 'asc' },
        skip: (pagina - 1) * CUPONES_POR_PAGINA,
        take: CUPONES_POR_PAGINA
    })

    return {
        cupones,
        total,
        pagina,
        porPagina: CUPONES_POR_PAGINA,
        totalPaginas
    }
})
