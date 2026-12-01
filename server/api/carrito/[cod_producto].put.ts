import { z } from 'zod'
import { requireClienteSession } from '../../utils/requireClienteSession'

const esquemaCantidad = z.object({
    cantidad: z.number().int().min(1).max(255)
})

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    const codProducto = Number(getRouterParam(event, 'cod_producto'))
    if (!Number.isSafeInteger(codProducto) || codProducto < 1) {
        throw createError({ statusCode: 400, message: 'El código de producto no es válido.' })
    }

    const resultado = esquemaCantidad.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'La cantidad solicitada no es válida.' })
    }

    const producto = await prisma.producto.findUnique({
        where: { cod_producto: codProducto },
        select: { stock: true, activo: true }
    })
    const existente = await prisma.carrito.findUnique({
        where: { id_cliente_cod_producto: { id_cliente: idCliente, cod_producto: codProducto } },
        select: { cantidad: true }
    })
    if (!producto?.activo || !existente) {
        throw createError({ statusCode: 404, message: 'El producto no está disponible en tu carrito.' })
    }

    const limite = Math.min(producto.stock, 255)
    if (resultado.data.cantidad > limite && resultado.data.cantidad >= existente.cantidad) {
        throw createError({ statusCode: 409, message: 'La cantidad supera el stock disponible.' })
    }

    const actualizacion = await prisma.carrito.updateMany({
        where: { id_cliente: idCliente, cod_producto: codProducto },
        data: { cantidad: resultado.data.cantidad }
    })
    if (!actualizacion.count) {
        throw createError({ statusCode: 404, message: 'El producto no está en tu carrito.' })
    }

    const registro = await prisma.carrito.findUniqueOrThrow({
        where: { id_cliente_cod_producto: { id_cliente: idCliente, cod_producto: codProducto } },
        include: {
            producto: {
                select: {
                    cod_producto: true,
                    nom_producto: true,
                    precio_unitario: true,
                    imagen: true,
                    stock: true
                }
            }
        }
    })

    return { ...registro.producto, cantidad: registro.cantidad }
})
