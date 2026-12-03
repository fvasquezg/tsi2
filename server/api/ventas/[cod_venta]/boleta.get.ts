import { createReadStream } from 'node:fs'
import { sendStream, setHeader } from 'h3'
import { requireClienteSession } from '../../../utils/requireClienteSession'
import { asegurarBoletaPdf } from '../../../utils/boletaPdf'

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    const codVenta = Number(getRouterParam(event, 'cod_venta'))
    if (!Number.isSafeInteger(codVenta) || codVenta < 1) {
        throw createError({ statusCode: 400, message: 'El número de compra no es válido.' })
    }

    const venta = await prisma.venta.findFirst({
        where: { cod_venta: codVenta, id_cliente: idCliente },
        select: { cod_venta: true }
    })
    if (!venta) {
        throw createError({ statusCode: 404, message: 'No se encontró la compra solicitada.' })
    }

    const rutaBoleta = await asegurarBoletaPdf(codVenta)
    setHeader(event, 'Content-Type', 'application/pdf')
    setHeader(event, 'Content-Disposition', `attachment; filename="boleta-${codVenta}.pdf"`)
    setHeader(event, 'Cache-Control', 'private, no-store')
    return sendStream(event, createReadStream(rutaBoleta))
})
