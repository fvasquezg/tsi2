import { Readable } from 'node:stream'
import PDFDocument from 'pdfkit'
import type { H3Event } from 'h3'
import { sendStream, setHeader } from 'h3'

type ColumnaInforme = {
    nombre: string
    peso: number
}

type DatosPdfInforme = {
    titulo: string
    periodo: string
    resumen?: string[]
    columnas: ColumnaInforme[]
    filas: string[][]
}

export async function generarPdfInforme(datos: DatosPdfInforme): Promise<Buffer> {
    const documento = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margin: 36,
        bufferPages: true
    })

    return await new Promise<Buffer>((resolve, reject) => {
        const fragmentos: Buffer[] = []
        documento.on('data', (fragmento: Buffer) => fragmentos.push(fragmento))
        documento.once('end', () => resolve(Buffer.concat(fragmentos)))
        documento.once('error', reject)

        const margen = documento.page.margins.left
        const anchoTabla = documento.page.width - margen - documento.page.margins.right
        const pesos = datos.columnas.reduce((suma, columna) => suma + columna.peso, 0)
        const anchos = datos.columnas.map(columna => anchoTabla * columna.peso / pesos)
        let y = 0

        function dibujarEncabezado() {
            documento.font('Helvetica-Bold').fontSize(17).fillColor('#243b53')
                .text(datos.titulo, margen, documento.page.margins.top, { width: anchoTabla })
            documento.font('Helvetica').fontSize(9).fillColor('#52606d')
                .text(datos.periodo, margen, documento.y + 5, { width: anchoTabla })
            if (datos.resumen?.length) {
                documento.font('Helvetica').fontSize(9).fillColor('#243b53')
                    .text(datos.resumen.join('  |  '), margen, documento.y + 5, { width: anchoTabla })
            }

            y = documento.y + 12
            let x = margen
            documento.font('Helvetica-Bold').fontSize(8).fillColor('#102a43')
            datos.columnas.forEach((columna, indice) => {
                const ancho = anchos[indice]
                documento.save()
                documento.fillColor('#d9e2ec').rect(x, y, ancho, 24).fill()
                documento.strokeColor('#bcccdc').rect(x, y, ancho, 24).stroke()
                documento.restore()
                documento.fillColor('#102a43').text(columna.nombre, x + 4, y + 7, {
                    width: Math.max(ancho - 8, 1),
                    height: 12
                })
                x += ancho
            })
            y += 24
        }

        function dibujarFila(fila: string[]) {
            documento.font('Helvetica').fontSize(8).fillColor('#243b53')
            const alturas = fila.map((celda, indice) =>
                documento.heightOfString(celda || '-', { width: Math.max(anchos[indice] - 8, 1) })
            )
            const alto = Math.max(20, ...alturas.map(altura => altura + 8))
            const limite = documento.page.height - documento.page.margins.bottom

            if (y + alto > limite) {
                documento.addPage()
                dibujarEncabezado()
            }

            let x = margen
            datos.columnas.forEach((_, indice) => {
                const ancho = anchos[indice]
                documento.save()
                documento.strokeColor('#d9e2ec').rect(x, y, ancho, alto).stroke()
                documento.restore()
                documento.fillColor('#243b53').text(fila[indice] || '-', x + 4, y + 4, {
                    width: Math.max(ancho - 8, 1)
                })
                x += ancho
            })
            y += alto
        }

        dibujarEncabezado()
        if (datos.filas.length === 0) {
            documento.font('Helvetica').fontSize(10).fillColor('#52606d')
                .text('No hay registros para los filtros seleccionados.', margen, y + 8)
        } else {
            datos.filas.forEach(dibujarFila)
        }
        documento.end()
    })
}

export function enviarPdfInforme(event: H3Event, archivo: Buffer, nombreArchivo: string) {
    setHeader(event, 'Content-Type', 'application/pdf')
    setHeader(event, 'Content-Disposition', `attachment; filename="${nombreArchivo}"`)
    setHeader(event, 'Cache-Control', 'private, no-store')
    return sendStream(event, Readable.from([archivo]))
}
