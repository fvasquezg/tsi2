import { requireEmpleadoSession } from '../../utils/requireEmpleadoSession'
import { esErrorPrisma } from '../../utils/erroresPrisma'
import { esquemaCategoriaAdmin, validarBody } from '../../utils/validacionesAdmin'

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const datos = validarBody(
        esquemaCategoriaAdmin,
        await readBody(event),
        'El nombre de la categoría debe tener entre 1 y 30 caracteres.'
    )

    try {
        const categoria = await prisma.categoria.create({ data: datos })
        return { ok: true, categoria }
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2002')) {
            throw createError({ statusCode: 409, message: 'Ya existe una categoría con ese nombre' })
        }
        throw error
    }
})
