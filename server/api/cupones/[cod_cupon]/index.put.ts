import { validarDatosCupon } from '../../../utils/validarCupon'

import { requireAdminSession } from '../../../utils/requireAdminSession'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const cod_cupon = Number(getRouterParam(event, 'cod_cupon'))
    if (!Number.isSafeInteger(cod_cupon) || cod_cupon < 1) {
        throw createError({ statusCode: 400, message: 'Código de cupón inválido' })
    }

    const data = validarDatosCupon(await readBody(event))
    try {
        const cupon = await prisma.cupon.update({
            where: { cod_cupon },
            data
        })
        return { ok: true, cupon }
    } catch (error: unknown) {
        if (typeof error === 'object' && error !== null && 'code' in error) {
            if (error.code === 'P2025') {
                throw createError({ statusCode: 404, message: 'El cupón no existe' })
            }
            if (error.code === 'P2002') {
                throw createError({ statusCode: 409, message: 'Ya existe un cupón con ese código' })
            }
        }
        throw error
    }
})
