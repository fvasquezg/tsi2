import { requireAdminSession } from '../../utils/requireAdminSession'
import { INFORME_POR_PAGINA, obtenerInformeStock, validarPaginaInforme } from '../../utils/informes'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const pagina = validarPaginaInforme(getQuery(event).pagina)
    return await obtenerInformeStock({ pagina, porPagina: INFORME_POR_PAGINA })
})
