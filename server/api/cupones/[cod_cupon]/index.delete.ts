import { requireAdminSession } from '../../../utils/requireAdminSession'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const cod_cupon = Number(getRouterParam(event, 'cod_cupon'))
    if (!Number.isSafeInteger(cod_cupon) || cod_cupon < 1) {
        throw createError({ statusCode: 400, message: 'Código de cupón inválido' })
    }

    try {
        await prisma.cupon.delete({ where: { cod_cupon } })
    } catch (error: unknown) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2025') {
            throw createError({ statusCode: 404, message: 'El cupón no existe' })
        }
        throw error
    }

    return { ok: true }
})
