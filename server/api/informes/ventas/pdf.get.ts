import { requireAdminSession } from '../../../utils/requireAdminSession'
import { generarPdfInforme, enviarPdfInforme } from '../../../utils/informePdf'
import {
    formatoMonedaInforme,
    obtenerInformeVentas,
    textoPeriodoInforme,
    validarRangoInforme
} from '../../../utils/informes'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const query = getQuery(event)
    const rango = validarRangoInforme(query.fechaDesde, query.fechaHasta)
    const informe = await obtenerInformeVentas(rango)
    const pdf = await generarPdfInforme({
        titulo: 'Informe de ventas',
        periodo: textoPeriodoInforme(rango),
        resumen: [
            `Pedidos: ${informe.resumen.cantidadPedidos}`,
            `Devueltos: ${informe.resumen.pedidosDevueltos}`,
            `Total no devuelto: ${formatoMonedaInforme(informe.resumen.montoNoDevuelto)}`
        ],
        columnas: [
            { nombre: 'N.º', peso: 8 },
            { nombre: 'Fecha', peso: 12 },
            { nombre: 'Cliente', peso: 27 },
            { nombre: 'Estado', peso: 17 },
            { nombre: 'Medio de pago', peso: 16 },
            { nombre: 'Total', peso: 20 }
        ],
        filas: informe.ventas.map(venta => [
            String(venta.cod_venta),
            venta.fecha,
            venta.nombreCliente,
            venta.estadoTexto,
            venta.metodoPagoTexto,
            formatoMonedaInforme(venta.total)
        ])
    })

    const desde = rango.textoDesde ?? 'inicio'
    const hasta = rango.textoHasta ?? 'fin'
    return enviarPdfInforme(event, pdf, `informe-ventas-${desde}-${hasta}.pdf`)
})
