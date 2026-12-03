import { requireAdminSession } from '../../../utils/requireAdminSession'
import { generarPdfInforme, enviarPdfInforme } from '../../../utils/informePdf'
import {
    formatoMonedaInforme,
    obtenerInformePedidos,
    textoPeriodoInforme,
    validarRangoInforme
} from '../../../utils/informes'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const query = getQuery(event)
    const rango = validarRangoInforme(query.fechaDesde, query.fechaHasta)
    const informe = await obtenerInformePedidos(rango)
    const pdf = await generarPdfInforme({
        titulo: 'Informe de pedidos',
        periodo: textoPeriodoInforme(rango),
        resumen: [`Pedidos encontrados: ${informe.pedidos.length}`],
        columnas: [
            { nombre: 'N.º', peso: 7 },
            { nombre: 'Fecha', peso: 11 },
            { nombre: 'Cliente / teléfono', peso: 22 },
            { nombre: 'Despacho', peso: 27 },
            { nombre: 'Estado', peso: 14 },
            { nombre: 'Productos', peso: 9 },
            { nombre: 'Total', peso: 10 }
        ],
        filas: informe.pedidos.map(pedido => [
            String(pedido.cod_venta),
            pedido.fecha,
            `${pedido.nombreCliente} / ${pedido.cliente.fono}`,
            pedido.direccionDespacho,
            pedido.estadoTexto,
            String(pedido._count.detalles),
            formatoMonedaInforme(pedido.total)
        ])
    })

    const desde = rango.textoDesde ?? 'inicio'
    const hasta = rango.textoHasta ?? 'fin'
    return enviarPdfInforme(event, pdf, `informe-pedidos-${desde}-${hasta}.pdf`)
})
