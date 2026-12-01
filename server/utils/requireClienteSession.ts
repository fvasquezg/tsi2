import type { H3Event } from 'h3'

export async function requireClienteSession(event: H3Event): Promise<number> {
    const { user } = await requireUserSession(event)
    const idCliente = user.id_cliente

    if (user.tipo_usuario !== 'cliente' || typeof idCliente !== 'number' || !Number.isSafeInteger(idCliente) || idCliente < 1) {
        throw createError({ statusCode: 403, message: 'Solo una cuenta de cliente puede usar el carrito.' })
    }

    const cliente = await prisma.cliente.findUnique({
        where: { id_cliente: idCliente },
        select: { activa: true }
    })

    if (!cliente?.activa) {
        throw createError({ statusCode: 403, message: 'La cuenta de cliente no está activa.' })
    }

    return idCliente
}
