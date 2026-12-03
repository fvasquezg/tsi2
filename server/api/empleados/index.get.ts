// server/api/empleados/index.get.ts
import { requireAdminSession } from '../../utils/requireAdminSession'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    return await prisma.empleado.findMany({
        omit: { contrasena: true },
        orderBy: { id_empleado: 'asc' }
    })
})