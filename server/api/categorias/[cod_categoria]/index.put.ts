import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'
import { esErrorPrisma } from '../../../utils/erroresPrisma'
import { esquemaCategoriaAdmin, validarBody, validarIdPositivo } from '../../../utils/validacionesAdmin'

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const cod_categoria = validarIdPositivo(
        getRouterParam(event, 'cod_categoria'),
        'Código de categoría inválido'
    )
    const datos = validarBody(
        esquemaCategoriaAdmin,
        await readBody(event),
        'El nombre de la categoría debe tener entre 1 y 30 caracteres.'
    )

    try {
        const categoria = await prisma.categoria.update({
            where: { cod_categoria },
            data: datos
        })
        return { ok: true, categoria }
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'La categoría no existe' })
        }
        if (esErrorPrisma(error, 'P2002')) {
            throw createError({ statusCode: 409, message: 'Ya existe una categoría con ese nombre' })
        }
        throw error
    }
})
