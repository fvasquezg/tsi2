import { requireClienteSession } from '../../utils/requireClienteSession'

const COMPRAS_POR_PAGINA = 10

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    const query = getQuery(event)
    const paginaSolicitada = Number(query.pagina ?? 1)

    if (
        typeof query.pagina === 'object'
        || !Number.isSafeInteger(paginaSolicitada)
        || paginaSolicitada < 1
    ) {
        throw createError({ statusCode: 400, message: 'El número de página no es válido.' })
    }

    const where = { id_cliente: idCliente }
    const total = await prisma.venta.count({ where })
    const totalPaginas = Math.ceil(total / COMPRAS_POR_PAGINA)
    const pagina = Math.min(paginaSolicitada, Math.max(totalPaginas, 1))
    const compras = await prisma.venta.findMany({
        where,
        orderBy: [{ fecha: 'desc' }, { cod_venta: 'desc' }],
        skip: (pagina - 1) * COMPRAS_POR_PAGINA,
        take: COMPRAS_POR_PAGINA,
        select: {
            cod_venta: true,
            fecha: true,
            total: true,
            estado: true,
            metodo_pago: true,
            tipo_entrega: true
        }
    })

    return {
        compras,
        total,
        pagina,
        porPagina: COMPRAS_POR_PAGINA,
        totalPaginas
    }
})
