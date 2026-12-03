import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'
import { esErrorPrisma } from '../../../utils/erroresPrisma'
import { validarIdPositivo } from '../../../utils/validacionesAdmin'

const esquemaContrasena = z.object({
    contrasenaNueva: z.string()
        .min(8)
        .max(72)
        .refine(contrasena => Buffer.byteLength(contrasena, 'utf8') <= 72)
})

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const idCliente = validarIdPositivo(
        getRouterParam(event, 'id_cliente'),
        'Código de cliente inválido.'
    )
    const resultado = esquemaContrasena.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({
            statusCode: 400,
            message: 'La contraseña debe tener entre 8 y 72 caracteres.'
        })
    }

    try {
        await prisma.cliente.update({
            where: { id_cliente: idCliente },
            data: { contrasena: await bcrypt.hash(resultado.data.contrasenaNueva, 10) },
            select: { id_cliente: true }
        })
        return { ok: true }
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'No se encontró el cliente.' })
        }
        throw error
    }
})
