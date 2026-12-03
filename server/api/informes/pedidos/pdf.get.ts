import { requireAdminSession } from '../../../utils/requireAdminSession'
import { generarPdfInforme, enviarPdfInforme } from '../../../utils/informePdf'
import {
    formatoMonedaInforme,
    obtenerInformePedidos,
    estadoVentaTexto,
    textoPeriodoInforme
} from '../../../utils/informes'
import { validarFiltrosPedidos } from '../../../utils/filtrosPedidos'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const query = getQuery(event)
    const filtros = validarFiltrosPedidos(query)
    const rango = {
        fechaDesde: filtros.fechaDesde,
        fechaHasta: filtros.fechaHasta,
        textoDesde: filtros.textoDesde,
        textoHasta: filtros.textoHasta
    }
    const informe = await obtenerInformePedidos(rango, { where: filtros.where })
    const periodo = [
        textoPeriodoInforme(rango),
        filtros.estado !== null ? `Estado: ${estadoVentaTexto(filtros.estado)}` : undefined,
        filtros.busqueda.trim() ? `Búsqueda: ${filtros.busqueda.trim()}` : undefined
    ].filter(Boolean).join(' · ')

    const pdf = await generarPdfInforme({
        titulo: 'Informe de pedidos',
        periodo,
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
