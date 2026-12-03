import { requireAdminSession } from '../../utils/requireAdminSession'
import { obtenerInformeStock } from '../../utils/informes'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    return await obtenerInformeStock()
})
