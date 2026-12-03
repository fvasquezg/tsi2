import { z } from 'zod'
import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'

const esquemaEstado = z.object({
    estado: z.number().int().min(1).max(4)
})

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const codVenta = Number(getRouterParam(event, 'cod_venta'))

    if (!Number.isSafeInteger(codVenta) || codVenta < 1) {
        throw createError({ statusCode: 400, message: 'El número de pedido no es válido.' })
    }

    const resultado = esquemaEstado.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'Selecciona un estado válido para el pedido.' })
    }

    try {
        const pedido = await prisma.venta.update({
            where: { cod_venta: codVenta },
            data: { estado: resultado.data.estado },
            select: { cod_venta: true, estado: true }
        })
        return { ok: true, pedido }
    } catch (error: unknown) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2025') {
            throw createError({ statusCode: 404, message: 'No se encontró el pedido.' })
        }
        throw error
    }
})
