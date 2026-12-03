const STOCK_MAXIMO = 65_535

type DatosAjusteStock = {
    cod_producto: number
    id_empleado: number
    cantidad: number
    motivo: string
}

type TransaccionAjusteStock<T> = {
    producto: {
        findUnique(args: {
            where: { cod_producto: number }
            select: { stock: true }
        }): Promise<{ stock: number } | null>
        updateMany(args: {
            where: {
                cod_producto: number
                stock: { gte?: number; lte?: number }
            }
            data: { stock: { increment: number } }
        }): Promise<{ count: number }>
    }
    ajusteStock: {
        create(args: {
            data: DatosAjusteStock
            include: {
                producto: { select: { nom_producto: true } }
                empleado: { select: { nombres: true; ap_paterno: true } }
            }
        }): Promise<T>
    }
}

export async function registrarAjusteStock<T>(
    tx: TransaccionAjusteStock<T>,
    datos: DatosAjusteStock
): Promise<T> {
    const producto = await tx.producto.findUnique({
        where: { cod_producto: datos.cod_producto },
        select: { stock: true }
    })

    if (!producto) {
        throw createError({ statusCode: 404, message: 'El producto no existe.' })
    }

    if (datos.cantidad < 0 && producto.stock < -datos.cantidad) {
        throw createError({
            statusCode: 400,
            message: `Stock insuficiente: el producto tiene ${producto.stock} unidades y se intenta restar ${-datos.cantidad}.`
        })
    }

    const condicionStock = datos.cantidad > 0
        ? { lte: STOCK_MAXIMO - datos.cantidad }
        : { gte: -datos.cantidad }
    const actualizacion = await tx.producto.updateMany({
        where: {
            cod_producto: datos.cod_producto,
            stock: condicionStock
        },
        data: { stock: { increment: datos.cantidad } }
    })

    if (!actualizacion.count) {
        throw createError({
            statusCode: 409,
            message: 'El stock cambió o alcanzaría un valor fuera del rango permitido. Actualiza e intenta nuevamente.'
        })
    }

    return tx.ajusteStock.create({
        data: datos,
        include: {
            producto: { select: { nom_producto: true } },
            empleado: { select: { nombres: true, ap_paterno: true } }
        }
    })
}
