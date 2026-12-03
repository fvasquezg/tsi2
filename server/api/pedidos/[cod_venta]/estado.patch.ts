import { z } from 'zod'
import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'
import { cancelarPedidoTx } from '../../../utils/cancelarPedidoTx'

const esquemaEstado = z.object({
    estado: z.number().int().min(1).max(5)
})

export default defineEventHandler(async (event) => {
    const idEmpleado = await requireEmpleadoSession(event)
    const codVenta = Number(getRouterParam(event, 'cod_venta'))

    if (!Number.isSafeInteger(codVenta) || codVenta < 1) {
        throw createError({ statusCode: 400, message: 'El número de pedido no es válido.' })
    }

    const resultado = esquemaEstado.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'Selecciona un estado válido para el pedido.' })
    }

    const pedido = await prisma.$transaction(async (tx) => {
        if (resultado.data.estado === 5) {
            return cancelarPedidoTx(tx, codVenta, idEmpleado)
        }

        const existente = await tx.venta.findUnique({
            where: { cod_venta: codVenta },
            select: { estado: true }
        })
        if (!existente) {
            throw createError({ statusCode: 404, message: 'No se encontró el pedido.' })
        }
        if (existente.estado === 5) {
            throw createError({ statusCode: 409, message: 'Un pedido cancelado no se puede reactivar.' })
        }

        const actualizacion = await tx.venta.updateMany({
            where: { cod_venta: codVenta, estado: existente.estado },
            data: { estado: resultado.data.estado }
        })
        if (!actualizacion.count) {
            throw createError({ statusCode: 409, message: 'El estado del pedido cambió. Actualiza e intenta nuevamente.' })
        }

        return { cod_venta: codVenta, estado: resultado.data.estado }
    })
    return { ok: true, pedido }
})
