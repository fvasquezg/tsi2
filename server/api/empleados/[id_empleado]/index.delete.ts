// server/api/empleados/[id_empleado]/index.delete.ts
import { requireAdminSession } from '../../../utils/requireAdminSession'
import { esErrorPrisma } from '../../../utils/erroresPrisma'
import { validarIdPositivo } from '../../../utils/validacionesAdmin'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const { user } = await requireUserSession(event)
    const id_empleado = validarIdPositivo(
        getRouterParam(event, 'id_empleado'),
        'Código de empleado inválido'
    )

    if (id_empleado === user.id_empleado) {
        throw createError({ statusCode: 400, message: 'No puede borrar su propia cuenta' })
    }

    const ajustesAsociados = await prisma.ajusteStock.count({
        where: { id_empleado }
    })

    if (ajustesAsociados > 0) {
        throw createError({
            statusCode: 409,
            message: ajustesAsociados === 1
                ? 'No se puede eliminar esta cuenta porque tiene 1 ajuste de stock registrado. Puede desactivarla en su lugar.'
                : `No se puede eliminar esta cuenta porque tiene ${ajustesAsociados} ajustes de stock registrados. Puede desactivarla en su lugar.`
        })
    }

    try {
        await prisma.empleado.delete({
            where: { id_empleado }
        })
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'El empleado no existe' })
        }
        throw error
    }

    return { ok: true }
})