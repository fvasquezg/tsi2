import { requireAdminSession } from '../../../utils/requireAdminSession'
import { generarPdfInforme, enviarPdfInforme } from '../../../utils/informePdf'
import { obtenerInformeStock } from '../../../utils/informes'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const informe = await obtenerInformeStock()
    const pdf = await generarPdfInforme({
        titulo: 'Informe de stock',
        periodo: `Generado: ${new Intl.DateTimeFormat('es-CL', {
            timeZone: 'America/Santiago',
            dateStyle: 'long'
        }).format(new Date())}`,
        resumen: [
            `Productos: ${informe.resumen.totalProductos}`,
            `Sin stock: ${informe.resumen.sinStock}`,
            `Bajo stock crítico: ${informe.resumen.bajoStock}`,
            `Disponibles: ${informe.resumen.disponibles}`
        ],
        columnas: [
            { nombre: 'Código', peso: 8 },
            { nombre: 'Producto', peso: 22 },
            { nombre: 'Marca', peso: 14 },
            { nombre: 'Categorías', peso: 20 },
            { nombre: 'Stock', peso: 8 },
            { nombre: 'Crítico', peso: 8 },
            { nombre: 'Estado', peso: 12 },
            { nombre: 'Catálogo', peso: 8 }
        ],
        filas: informe.productos.map(producto => [
            String(producto.cod_producto),
            producto.nom_producto,
            producto.marca,
            producto.categorias,
            String(producto.stock),
            String(producto.stock_critico),
            producto.estadoStock,
            producto.activo ? 'Activo' : 'Inactivo'
        ])
    })

    return enviarPdfInforme(event, pdf, 'informe-stock.pdf')
})
