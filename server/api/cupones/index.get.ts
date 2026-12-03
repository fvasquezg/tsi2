import { requireAdminSession } from '../../utils/requireAdminSession'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    return await prisma.cupon.findMany({
        orderBy: { codigo: 'asc' }
    })
})
