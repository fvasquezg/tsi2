import { requireClienteSession } from '../../utils/requireClienteSession'

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    const codVenta = Number(getRouterParam(event, 'cod_venta'))

    if (!Number.isSafeInteger(codVenta) || codVenta < 1) {
        throw createError({ statusCode: 400, message: 'El número de compra no es válido.' })
    }

    const venta = await prisma.venta.findFirst({
        where: {
            cod_venta: codVenta,
            id_cliente: idCliente
        },
        select: {
            cod_venta: true,
            fecha: true,
            total_neto: true,
            iva: true,
            total: true,
            estado: true,
            metodo_pago: true,
            tipo_entrega: true,
            cupon: {
                select: {
                    codigo: true,
                    porcentaje_descuento: true
                }
            },
            envio: {
                select: {
                    direccion_venta: true,
                    cod_comuna: true,
                    costo_envio: true,
                    comuna: { select: { nom_comuna: true } }
                }
            },
            detalles: {
                orderBy: { cod_producto: 'asc' },
                select: {
                    cantidad: true,
                    precio_unitario: true,
                    subtotal: true,
                    producto: { select: { nom_producto: true } }
                }
            }
        }
    })

    if (!venta) {
        throw createError({ statusCode: 404, message: 'No se encontró la compra solicitada.' })
    }

    return venta
})
