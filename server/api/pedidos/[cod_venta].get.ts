import { requireEmpleadoSession } from '../../utils/requireEmpleadoSession'

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const codVenta = Number(getRouterParam(event, 'cod_venta'))

    if (!Number.isSafeInteger(codVenta) || codVenta < 1) {
        throw createError({ statusCode: 400, message: 'El número de pedido no es válido.' })
    }

    const pedido = await prisma.venta.findUnique({
        where: { cod_venta: codVenta },
        select: {
            cod_venta: true,
            fecha: true,
            total_neto: true,
            iva: true,
            total: true,
            estado: true,
            metodo_pago: true,
            tipo_entrega: true,
            cliente: {
                select: {
                    id_cliente: true,
                    nombres: true,
                    ap_paterno: true,
                    ap_materno: true,
                    correo: true,
                    fono: true
                }
            },
            cupon: {
                select: { codigo: true, porcentaje_descuento: true }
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

    if (!pedido) {
        throw createError({ statusCode: 404, message: 'No se encontró el pedido.' })
    }

    return pedido
})
