import { requireClienteSession } from '../../utils/requireClienteSession'

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    const codProducto = Number(getRouterParam(event, 'cod_producto'))
    if (!Number.isSafeInteger(codProducto) || codProducto < 1) {
        throw createError({ statusCode: 400, message: 'El código de producto no es válido.' })
    }

    await prisma.carrito.deleteMany({
        where: { id_cliente: idCliente, cod_producto: codProducto }
    })

    return { ok: true }
})
