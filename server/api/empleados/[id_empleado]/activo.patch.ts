import { z } from 'zod'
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
    const resultado = z.object({ activa: z.boolean() }).safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'El estado debe ser verdadero o falso' })
    }
    const { activa } = resultado.data

    if (id_empleado === user.id_empleado && !activa) {
        throw createError({ statusCode: 400, message: 'No puede desactivar su propia cuenta' })
    }

    try {
        const empleado = await prisma.empleado.update({
            where: { id_empleado },
            data: { activa },
            omit: { contrasena: true }
        })

        return {
            ok: true,
            empleado
        }
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'El empleado no existe' })
        }
        throw error
    }
})