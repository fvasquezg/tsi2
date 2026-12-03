import { requireEmpleadoSession } from '../../utils/requireEmpleadoSession'

const COMPRAS_POR_PAGINA = 10

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const idCliente = Number(getRouterParam(event, 'id_cliente'))
    const query = getQuery(event)
    const paginaSolicitada = Number(query.pagina ?? 1)

    if (!Number.isSafeInteger(idCliente) || idCliente < 1) {
        throw createError({ statusCode: 400, message: 'El número de cliente no es válido.' })
    }
    if (
        typeof query.pagina === 'object'
        || !Number.isSafeInteger(paginaSolicitada)
        || paginaSolicitada < 1
    ) {
        throw createError({ statusCode: 400, message: 'El número de página no es válido.' })
    }

    const cliente = await prisma.cliente.findUnique({
        where: { id_cliente: idCliente },
        select: {
            id_cliente: true,
            correo: true,
            nombres: true,
            ap_paterno: true,
            ap_materno: true,
            direccion: true,
            fono: true,
            activa: true,
            comuna: { select: { nom_comuna: true } }
        }
    })
    if (!cliente) {
        throw createError({ statusCode: 404, message: 'No se encontró el cliente.' })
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

    return { cliente, compras, total, pagina, porPagina: COMPRAS_POR_PAGINA, totalPaginas }
})
