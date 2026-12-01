import { requireClienteSession } from '../../utils/requireClienteSession'

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    const registros = await prisma.carrito.findMany({
        where: { id_cliente: idCliente },
        include: {
            producto: {
                select: {
                    cod_producto: true,
                    nom_producto: true,
                    precio_unitario: true,
                    imagen: true,
                    stock: true,
                    activo: true
                }
            }
        },
        orderBy: { cod_producto: 'asc' }
    })

    const codigosInactivos = registros.filter(item => !item.producto.activo).map(item => item.cod_producto)
    if (codigosInactivos.length) {
        await prisma.carrito.deleteMany({
            where: { id_cliente: idCliente, cod_producto: { in: codigosInactivos } }
        })
    }

    return registros
        .filter(item => item.producto.activo)
        .map(({ producto, cantidad }) => ({ ...producto, cantidad }))
})
