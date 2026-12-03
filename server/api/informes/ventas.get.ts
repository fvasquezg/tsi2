import { requireAdminSession } from '../../utils/requireAdminSession'
import { obtenerInformeVentas, validarRangoInforme } from '../../utils/informes'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const query = getQuery(event)
    const rango = validarRangoInforme(query.fechaDesde, query.fechaHasta)
    return await obtenerInformeVentas(rango)
})
