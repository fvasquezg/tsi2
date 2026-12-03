import { requireAdminSession } from '../../utils/requireAdminSession'
import { obtenerInformePedidos, validarRangoInforme } from '../../utils/informes'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const query = getQuery(event)
    const rango = validarRangoInforme(query.fechaDesde, query.fechaHasta)
    return await obtenerInformePedidos(rango)
})
