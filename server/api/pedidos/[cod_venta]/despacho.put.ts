import { z } from 'zod'
import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'
import { diaSemanaChile, puedeDespacharComuna } from '#shared/utils/coberturaComunas'

const esquemaDespacho = z.object({
    direccion_venta: z.string().trim().min(1).max(100),
    cod_comuna: z.number().int().positive()
})

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const codVenta = Number(getRouterParam(event, 'cod_venta'))

    if (!Number.isSafeInteger(codVenta) || codVenta < 1) {
        throw createError({ statusCode: 400, message: 'El número de pedido no es válido.' })
    }

    const resultado = esquemaDespacho.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'Ingresa una dirección y una comuna válidas.' })
    }

    return await prisma.$transaction(async (tx) => {
        const pedido = await tx.venta.findUnique({
            where: { cod_venta: codVenta },
            select: {
                estado: true,
                tipo_entrega: true,
                total: true,
                envio: { select: { costo_envio: true } }
            }
        })

        if (!pedido) {
            throw createError({ statusCode: 404, message: 'No se encontró el pedido.' })
        }
        if (pedido.tipo_entrega !== 1) {
            throw createError({ statusCode: 409, message: 'Este pedido es para retiro y no tiene despacho.' })
        }
        if (pedido.estado === 3 || pedido.estado === 4 || pedido.estado === 5) {
            throw createError({ statusCode: 409, message: 'No se pueden cambiar los datos de despacho de un pedido entregado, devuelto o cancelado.' })
        }

        const comuna = await tx.comunasHabilitadas.findUnique({
            where: { cod_comuna: resultado.data.cod_comuna },
            select: {
                cod_comuna: true,
                nom_comuna: true,
                activa: true,
                costo_envio: true,
                dia_desde: true,
                dia_hasta: true
            }
        })
        if (
            !comuna?.activa
            || !puedeDespacharComuna(comuna.dia_desde, comuna.dia_hasta, diaSemanaChile())
        ) {
            throw createError({ statusCode: 400, message: 'La comuna seleccionada no está habilitada para despacho.' })
        }

        const costoAnterior = pedido.envio?.costo_envio ?? 0
        const total = pedido.total + comuna.costo_envio - costoAnterior
        if (!Number.isSafeInteger(total) || total < 0 || total > 2_147_483_647) {
            throw createError({ statusCode: 400, message: 'El nuevo costo de envío supera el monto permitido.' })
        }

        const datosEnvio = {
            direccion_venta: resultado.data.direccion_venta,
            costo_envio: comuna.costo_envio,
            comuna: { connect: { cod_comuna: comuna.cod_comuna } }
        }

        await tx.envio.upsert({
            where: { cod_venta: codVenta },
            create: {
                cod_venta: codVenta,
                ...datosEnvio
            },
            update: datosEnvio
        })
        await tx.venta.update({
            where: { cod_venta: codVenta },
            data: { total }
        })

        return {
            ok: true,
            despacho: {
                direccion_venta: resultado.data.direccion_venta,
                cod_comuna: comuna.cod_comuna,
                nom_comuna: comuna.nom_comuna,
                costo_envio: comuna.costo_envio,
                total
            }
        }
    })
})
