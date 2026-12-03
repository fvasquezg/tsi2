import { registrarAjusteStock } from './ajusteStockTx'

type TransaccionCancelarPedido = Parameters<typeof registrarAjusteStock>[0] & {
    venta: {
        findUnique(args: {
            where: { cod_venta: number }
            select: {
                estado: true
                detalles: { select: { cod_producto: true; cantidad: true } }
            }
        }): Promise<{
            estado: number
            detalles: { cod_producto: number; cantidad: number }[]
        } | null>
        updateMany(args: {
            where: { cod_venta: number; estado: number }
            data: { estado: number }
        }): Promise<{ count: number }>
    }
}

export async function cancelarPedidoTx(
    tx: TransaccionCancelarPedido,
    codVenta: number,
    idEmpleado: number
): Promise<{ cod_venta: number; estado: 5 }> {
    const pedido = await tx.venta.findUnique({
        where: { cod_venta: codVenta },
        select: {
            estado: true,
            detalles: { select: { cod_producto: true, cantidad: true } }
        }
    })

    if (!pedido) {
        throw createError({ statusCode: 404, message: 'No se encontró el pedido.' })
    }
    if (pedido.estado === 5) {
        return { cod_venta: codVenta, estado: 5 }
    }
    if (pedido.estado !== 1 && pedido.estado !== 2) {
        throw createError({ statusCode: 409, message: 'Solo se pueden cancelar pedidos en preparación o en reparto.' })
    }

    const actualizacion = await tx.venta.updateMany({
        where: { cod_venta: codVenta, estado: pedido.estado },
        data: { estado: 5 }
    })
    if (!actualizacion.count) {
        throw createError({ statusCode: 409, message: 'El estado del pedido cambió. Actualiza e intenta nuevamente.' })
    }

    for (const detalle of pedido.detalles) {
        await registrarAjusteStock(tx, {
            cod_producto: detalle.cod_producto,
            id_empleado: idEmpleado,
            cantidad: detalle.cantidad,
            motivo: `Cancelación pedido #${codVenta}`
        })
    }

    return { cod_venta: codVenta, estado: 5 }
}
