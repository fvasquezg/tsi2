import { z } from 'zod'
import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'

const esquemaContacto = z.object({
    nombres: z.string().trim().min(1).max(50),
    ap_paterno: z.string().trim().min(1).max(30),
    ap_materno: z.string().trim().min(1).max(30),
    fono: z.string().trim().min(1).max(12)
})

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const codVenta = Number(getRouterParam(event, 'cod_venta'))
    if (!Number.isSafeInteger(codVenta) || codVenta < 1) {
        throw createError({ statusCode: 400, message: 'El número de pedido no es válido.' })
    }

    const resultado = esquemaContacto.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'Ingresa nombres, apellidos y teléfono válidos.' })
    }

    return await prisma.$transaction(async (tx) => {
        const pedido = await tx.venta.findUnique({
            where: { cod_venta: codVenta },
            select: { id_cliente: true }
        })
        if (!pedido) {
            throw createError({ statusCode: 404, message: 'No se encontró el pedido.' })
        }

        const cliente = await tx.cliente.update({
            where: { id_cliente: pedido.id_cliente },
            data: resultado.data,
            select: {
                id_cliente: true,
                nombres: true,
                ap_paterno: true,
                ap_materno: true,
                fono: true
            }
        })
        return { ok: true, cliente }
    })
})
