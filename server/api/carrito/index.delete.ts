import { requireClienteSession } from '../../utils/requireClienteSession'

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    await prisma.carrito.deleteMany({ where: { id_cliente: idCliente } })
    return { ok: true }
})
