import { requireAdminSession } from '../../utils/requireAdminSession'
import {
    INFORME_POR_PAGINA,
    obtenerInformeVentas,
    validarPaginaInforme,
    validarRangoInforme
} from '../../utils/informes'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const query = getQuery(event)
    const rango = validarRangoInforme(query.fechaDesde, query.fechaHasta)
    const pagina = validarPaginaInforme(query.pagina)
    return await obtenerInformeVentas(rango, { pagina, porPagina: INFORME_POR_PAGINA })
})
