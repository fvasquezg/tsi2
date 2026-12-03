import { z } from 'zod'
import { requireClienteSession } from '../../utils/requireClienteSession'
import { fechaActualChile } from '#shared/utils/fechaChile'
import { esComunaPermitida, puedeDespacharComuna } from '#shared/utils/coberturaComunas'
import { generarBoletaPdf } from '../../utils/boletaPdf'

const esquemaCompra = z.object({
    tipo_entrega: z.union([z.literal(1), z.literal(2)]),
    metodo_pago: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    codigo_cupon: z.string().trim().min(1).max(20).optional()
})

const TASA_IVA = 19

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    const resultado = esquemaCompra.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'Revisa el tipo de entrega y el medio de pago.' })
    }

    const { tipo_entrega, metodo_pago, codigo_cupon } = resultado.data

    const compra = await prisma.$transaction(async (tx) => {
        const cliente = await tx.cliente.findUnique({
            where: { id_cliente: idCliente },
            select: {
                activa: true,
                direccion: true,
                cod_comuna: true,
                comuna: {
                    select: {
                        cod_comuna: true,
                        costo_envio: true,
                        activa: true,
                        nom_comuna: true,
                        dia_desde: true,
                        dia_hasta: true
                    }
                }
            }
        })

        if (!cliente?.activa) {
            throw createError({ statusCode: 403, message: 'La cuenta de cliente no está activa.' })
        }

        const carrito = await tx.carrito.findMany({
            where: { id_cliente: idCliente },
            include: {
                producto: {
                    select: {
                        cod_producto: true,
                        precio_unitario: true,
                        stock: true,
                        activo: true
                    }
                }
            }
        })

        if (!carrito.length) {
            throw createError({ statusCode: 409, message: 'El carrito está vacío.' })
        }

        let subtotal = 0
        for (const item of carrito) {
            if (!item.producto.activo) {
                throw createError({ statusCode: 409, message: 'Uno de los productos ya no está disponible.' })
            }
            if (item.cantidad > item.producto.stock) {
                throw createError({ statusCode: 409, message: 'El stock cambió. Actualiza las cantidades del carrito.' })
            }
            subtotal += item.producto.precio_unitario * item.cantidad
        }

        let cupon: { cod_cupon: number; porcentaje_descuento: number } | null = null
        if (codigo_cupon) {
            const encontrado = await tx.cupon.findUnique({ where: { codigo: codigo_cupon } })
            if (
                !encontrado
                || !encontrado.activo
                || encontrado.fecha_limite.toISOString().slice(0, 10) < fechaActualChile()
            ) {
                throw createError({ statusCode: 400, message: 'El cupón no existe, está inactivo o está vencido.' })
            }
            cupon = {
                cod_cupon: encontrado.cod_cupon,
                porcentaje_descuento: encontrado.porcentaje_descuento
            }
        }

        let costoEnvio = 0
        if (tipo_entrega === 1) {
            if (!esComunaPermitida(cliente.comuna.nom_comuna)) {
                throw createError({ statusCode: 409, message: 'Tu comuna no pertenece a la cobertura habilitada.' })
            }
            if (!cliente.comuna.activa) {
                throw createError({
                    statusCode: 409,
                    message: 'Tu comuna no está habilitada para despacho. Actualiza los datos de tu cuenta o selecciona retiro.'
                })
            }
            if (!puedeDespacharComuna(
                cliente.comuna.nom_comuna,
                undefined,
                cliente.comuna.dia_desde,
                cliente.comuna.dia_hasta
            )) {
                throw createError({
                    statusCode: 409,
                    message: 'Santo Domingo solo permite despacho los días martes, miércoles y jueves.'
                })
            }
            costoEnvio = cliente.comuna.costo_envio
        }

        const descuento = cupon ? Math.round(subtotal * cupon.porcentaje_descuento / 100) : 0
        const subtotalConDescuento = subtotal - descuento
        const iva = Math.round(subtotalConDescuento * TASA_IVA / 100)
        const total_neto = subtotalConDescuento
        const total = subtotalConDescuento + iva + costoEnvio
        if (!Number.isSafeInteger(total) || total < 0 || total > 2_147_483_647) {
            throw createError({ statusCode: 400, message: 'El total de la compra supera el monto permitido.' })
        }

        for (const item of carrito) {
            const actualizacion = await tx.producto.updateMany({
                where: {
                    cod_producto: item.cod_producto,
                    activo: true,
                    stock: { gte: item.cantidad }
                },
                data: { stock: { decrement: item.cantidad } }
            })
            if (!actualizacion.count) {
                throw createError({ statusCode: 409, message: 'El stock cambió durante la compra. Actualiza el carrito.' })
            }
        }

        const venta = await tx.venta.create({
            data: {
                cliente: { connect: { id_cliente: idCliente } },
                total_neto,
                iva: TASA_IVA,
                total,
                estado: 1,
                metodo_pago,
                tipo_entrega,
                ...(cupon ? { cupon: { connect: { cod_cupon: cupon.cod_cupon } } } : {}),
                ...(tipo_entrega === 1
                    ? {
                        envio: {
                            create: {
                                direccion_venta: cliente.direccion,
                                costo_envio: costoEnvio,
                                comuna: { connect: { cod_comuna: cliente.cod_comuna } }
                            }
                        }
                    }
                    : {}),
                detalles: {
                    create: carrito.map(item => ({
                        cantidad: item.cantidad,
                        precio_unitario: item.producto.precio_unitario,
                        subtotal: item.producto.precio_unitario * item.cantidad,
                        producto: { connect: { cod_producto: item.cod_producto } }
                    }))
                }
            },
            select: { cod_venta: true }
        })

        await tx.carrito.deleteMany({ where: { id_cliente: idCliente } })

        return {
            ok: true,
            cod_venta: venta.cod_venta,
            subtotal,
            descuento,
            costo_envio: costoEnvio,
            total
        }
    })

    let boletaGenerada = false
    try {
        await generarBoletaPdf(compra.cod_venta)
        boletaGenerada = true
    } catch (error: unknown) {
        console.error(`La compra #${compra.cod_venta} se registró, pero no se pudo generar su boleta PDF.`, error)
    }

    return {
        ...compra,
        boleta_generada: boletaGenerada
    }
})
