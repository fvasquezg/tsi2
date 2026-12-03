import { requireClienteSession } from '../../utils/requireClienteSession'

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    return await prisma.venta.findMany({
        where: { id_cliente: idCliente },
        orderBy: [{ fecha: 'desc' }, { cod_venta: 'desc' }],
        select: {
            cod_venta: true,
            fecha: true,
            total: true,
            estado: true,
            metodo_pago: true,
            tipo_entrega: true
        }
    })
})
