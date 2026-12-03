// Este endpoint es para cambiar unicamente el estado del producto de activo a no activo o visceversa

import { z } from 'zod'
import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'
import { esErrorPrisma } from '../../../utils/erroresPrisma'
import { validarIdPositivo } from '../../../utils/validacionesAdmin'

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const cod_producto = validarIdPositivo(
        getRouterParam(event, 'cod_producto'),
        'Código de producto inválido'
    )
    const resultado = z.object({ activo: z.boolean() }).safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'El estado debe ser verdadero o falso' })
    }
    const { activo } = resultado.data

    try {
        const producto = await prisma.producto.update({
            where: { cod_producto },
            data: { activo },
            include: {
                marca: true,
                categorias: { include: { categoria: true } }
            }
        })

        return {
            ok: true,
            producto
        }
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'El producto no existe' })
        }
        throw error
    }
})