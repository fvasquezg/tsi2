import { z } from 'zod'
import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'
import { esErrorPrisma } from '../../../utils/erroresPrisma'

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)

    const cod_comuna = Number(getRouterParam(event, 'cod_comuna'))
    if (!Number.isSafeInteger(cod_comuna) || cod_comuna < 1) {
        throw createError({ statusCode: 400, message: 'Código de comuna inválido' })
    }

    const resultado = z.object({ activa: z.boolean() }).safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'El estado debe ser verdadero o falso' })
    }
    const { activa } = resultado.data

    try {
        const comuna = await prisma.comunasHabilitadas.update({
            where: { cod_comuna },
            data: { activa }
        })
        return { ok: true, comuna }
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'La comuna no existe' })
        }
        throw error
    }
})
