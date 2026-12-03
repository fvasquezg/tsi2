import { validarDatosCupon } from '../../utils/validarCupon'
import { requireAdminSession } from '../../utils/requireAdminSession'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const data = validarDatosCupon(await readBody(event))

    try {
        const cupon = await prisma.cupon.create({ data })
        return { ok: true, cupon }
    } catch (error: unknown) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
            throw createError({ statusCode: 409, message: 'Ya existe un cupón con ese código' })
        }
        throw error
    }
})
