import { z } from 'zod'
import { requireClienteSession } from '../../utils/requireClienteSession'
import { fechaActualChile } from '#shared/utils/fechaChile'

const esquemaCodigo = z.object({
    codigo: z.string().trim().min(1).max(20)
})

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    const resultado = esquemaCodigo.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'Ingresa un código de cupón válido.' })
    }

    const [cupon, carrito] = await Promise.all([
        prisma.cupon.findUnique({ where: { codigo: resultado.data.codigo } }),
        prisma.carrito.findMany({
            where: { id_cliente: idCliente },
            include: { producto: { select: { precio_unitario: true, activo: true } } }
        })
    ])

    if (!cupon || !cupon.activo || cupon.fecha_limite.toISOString().slice(0, 10) < fechaActualChile()) {
        throw createError({ statusCode: 400, message: 'El cupón no existe, está inactivo o está vencido.' })
    }

    if (!carrito.length || carrito.some(item => !item.producto.activo)) {
        throw createError({ statusCode: 409, message: 'El carrito cambió. Actualízalo antes de aplicar el cupón.' })
    }

    const subtotal = carrito.reduce(
        (total, item) => total + item.producto.precio_unitario * item.cantidad,
        0
    )

    return {
        codigo: cupon.codigo,
        porcentaje_descuento: cupon.porcentaje_descuento,
        descuento: Math.round(subtotal * cupon.porcentaje_descuento / 100)
    }
})
