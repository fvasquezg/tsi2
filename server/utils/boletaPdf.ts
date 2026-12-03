import { randomUUID } from 'node:crypto'
import { createWriteStream, existsSync } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import PDFDocument from 'pdfkit'
import { prisma } from './prisma'
import { calcularMontosVenta } from '#shared/utils/ivaIncluido'

const directorioBoletas = resolve(process.cwd(), '.data', 'boletas')

function rutaBoleta(codVenta: number): string {
    return join(directorioBoletas, `boleta-${codVenta}.pdf`)
}

function formatoPrecio(valor: number): string {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        maximumFractionDigits: 0
    }).format(valor)
}

function metodoPagoTexto(metodo: number): string {
    return ({
        1: 'Débito',
        2: 'Crédito',
        3: 'Transferencia',
        4: 'Efectivo'
    } as Record<number, string>)[metodo] ?? 'No especificado'
}

export async function asegurarBoletaPdf(codVenta: number): Promise<string> {
    const ruta = rutaBoleta(codVenta)
    if (!existsSync(ruta)) {
        await generarBoletaPdf(codVenta)
    }
    return ruta
}

export async function generarBoletaPdf(codVenta: number): Promise<string> {
    const venta = await prisma.venta.findUnique({
        where: { cod_venta: codVenta },
        include: {
            cliente: {
                select: {
                    nombres: true,
                    ap_paterno: true,
                    ap_materno: true,
                    correo: true
                }
            },
            cupon: {
                select: {
                    codigo: true,
                    porcentaje_descuento: true
                }
            },
            detalles: {
                include: {
                    producto: { select: { nom_producto: true } }
                }
            },
            envio: {
                include: {
                    comuna: { select: { nom_comuna: true } }
                }
            }
        }
    })

    if (!venta) {
        throw createError({ statusCode: 404, message: 'No se encontró la compra para generar su boleta.' })
    }

    await mkdir(directorioBoletas, { recursive: true })
    const rutaFinal = rutaBoleta(codVenta)
    const rutaTemporal = join(directorioBoletas, `.boleta-${codVenta}-${randomUUID()}.tmp`)
    const documento = new PDFDocument({ size: 'A4', margin: 48 })
    const salida = createWriteStream(rutaTemporal, { flags: 'wx' })

    try {
        await new Promise<void>((resolvePromise, rejectPromise) => {
            const fallar = (error: Error) => {
                salida.destroy()
                documento.destroy()
                rejectPromise(error)
            }

            salida.once('finish', resolvePromise)
            salida.once('error', fallar)
            documento.once('error', fallar)
            documento.pipe(salida)

            try {
                const margen = 48
                const ancho = documento.page.width - margen * 2
                documento.font('Helvetica-Bold').fontSize(20).text('PetFood Cartagena')
                documento.moveDown(0.35)
                documento.fontSize(16).text('BOLETA ACADÉMICA')
                documento.font('Helvetica').fontSize(9).fillColor('#666666')
                    .text('Documento académico sin validez tributaria')
                documento.fillColor('#000000').moveDown(0.8)
                documento.fontSize(10)
                    .text(`N.º de compra: ${venta.cod_venta}`)
                    .text(`Fecha: ${new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', dateStyle: 'long' }).format(venta.fecha)}`)
                    .text(`Cliente: ${[venta.cliente.nombres, venta.cliente.ap_paterno, venta.cliente.ap_materno].join(' ')}`)
                    .text(`Correo: ${venta.cliente.correo}`)
                    .text(`Medio de pago: ${metodoPagoTexto(venta.metodo_pago)}`)
                    .text(`Entrega: ${venta.tipo_entrega === 1 ? 'Despacho' : 'Retiro en tienda'}`)

                if (venta.envio) {
                    documento.text(`Dirección: ${venta.envio.direccion_venta}, ${venta.envio.comuna.nom_comuna}`)
                }

                documento.moveDown(0.8)
                const inicioTabla = documento.y
                documento.moveTo(margen, inicioTabla).lineTo(margen + ancho, inicioTabla).stroke()
                let y = inicioTabla + 10
                const columnaProducto = 250
                const columnaCantidad = 45
                const columnaPrecio = 95
                const columnaSubtotal = ancho - columnaProducto - columnaCantidad - columnaPrecio

                documento.font('Helvetica-Bold').fontSize(9)
                documento.text('Producto', margen, y, { width: columnaProducto })
                documento.text('Cant.', margen + columnaProducto, y, { width: columnaCantidad, align: 'right' })
                documento.text('P. unitario', margen + columnaProducto + columnaCantidad, y, { width: columnaPrecio, align: 'right' })
                documento.text('Subtotal', margen + columnaProducto + columnaCantidad + columnaPrecio, y, { width: columnaSubtotal, align: 'right' })
                y += 18
                documento.font('Helvetica').fontSize(9)

                for (const detalle of venta.detalles) {
                    const nombre = detalle.producto.nom_producto
                    const alto = Math.max(18, documento.heightOfString(nombre, { width: columnaProducto }))
                    if (y + alto > documento.page.height - 155) {
                        documento.addPage()
                        y = documento.page.margins.top
                    }
                    documento.text(nombre, margen, y, { width: columnaProducto })
                    documento.text(String(detalle.cantidad), margen + columnaProducto, y, { width: columnaCantidad, align: 'right' })
                    documento.text(formatoPrecio(detalle.precio_unitario), margen + columnaProducto + columnaCantidad, y, { width: columnaPrecio, align: 'right' })
                    documento.text(formatoPrecio(detalle.subtotal), margen + columnaProducto + columnaCantidad + columnaPrecio, y, { width: columnaSubtotal, align: 'right' })
                    y += alto + 6
                }

                const subtotalProductos = venta.detalles.reduce((suma, detalle) => suma + detalle.subtotal, 0)
                const costoEnvio = venta.envio?.costo_envio ?? 0
                const descuento = venta.cupon
                    ? Math.round(subtotalProductos * venta.cupon.porcentaje_descuento / 100)
                    : 0
                const montoIva = calcularMontosVenta(subtotalProductos - descuento).iva
                const yResumen = Math.max(y + 8, documento.y + 8)

                documento.moveTo(margen, yResumen).lineTo(margen + ancho, yResumen).stroke()
                let fila = yResumen + 12
                const escribirMonto = (etiqueta: string, monto: number, negrita = false) => {
                    documento.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(negrita ? 11 : 10)
                    documento.text(etiqueta, margen, fila, { width: ancho - 120 })
                    documento.text(formatoPrecio(monto), margen + ancho - 120, fila, { width: 120, align: 'right' })
                    fila += negrita ? 22 : 18
                }

                escribirMonto('Productos (IVA incluido)', subtotalProductos)
                if (venta.cupon) {
                    documento.font('Helvetica').fontSize(9)
                        .text(`Cupón ${venta.cupon.codigo} (${venta.cupon.porcentaje_descuento}%)`, margen, fila)
                    fila += 16
                }
                if (descuento > 0) escribirMonto('Descuento', -descuento)
                if (venta.envio) escribirMonto('Despacho', costoEnvio)
                escribirMonto(`IVA incluido (${venta.iva}%, informativo)`, montoIva)
                escribirMonto('TOTAL', venta.total, true)
                documento.end()
            } catch (error: unknown) {
                salida.destroy()
                documento.destroy()
                rejectPromise(error)
            }
        })

        try {
            await rename(rutaTemporal, rutaFinal)
        } catch (error: unknown) {
            if (existsSync(rutaFinal)) {
                await rm(rutaTemporal, { force: true })
                return rutaFinal
            }
            throw error
        }

        return rutaFinal
    } catch (error: unknown) {
        try {
            await rm(rutaTemporal, { force: true })
        } catch (errorLimpieza: unknown) {
            console.error('No se pudo limpiar el PDF temporal de la boleta.', errorLimpieza)
        }
        throw error
    }
}
