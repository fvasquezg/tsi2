import { requireEmpleadoSession } from '../../utils/requireEmpleadoSession'
import { validarFiltrosPedidos } from '../../utils/filtrosPedidos'

const PEDIDOS_POR_PAGINA = 20

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const query = getQuery(event)
    const paginaSolicitada = Number(query.pagina ?? 1)
    const filtros = validarFiltrosPedidos(query)

    if (
        typeof query.pagina === 'object'
        || !Number.isSafeInteger(paginaSolicitada)
        || paginaSolicitada < 1
    ) {
        throw createError({ statusCode: 400, message: 'El número de página no es válido.' })
    }

    const total = await prisma.venta.count({ where: filtros.where })
    const totalPaginas = Math.ceil(total / PEDIDOS_POR_PAGINA)
    const pagina = Math.min(paginaSolicitada, Math.max(totalPaginas, 1))
    const pedidos = await prisma.venta.findMany({
        where: filtros.where,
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
