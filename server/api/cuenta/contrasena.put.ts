import bcrypt from 'bcryptjs'
import { z } from 'zod'

const esquemaContrasena = z.object({
    contrasenaActual: z.string().min(1, 'Debe ingresar su contraseña actual'),
    contrasenaNueva: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres')
})

export default defineEventHandler(async (event) => {
    const { user } = await requireUserSession(event)
    const resultado = esquemaContrasena.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: resultado.error.issues[0]?.message ?? 'Los datos no son válidos' })
    }

    if (user.tipo_usuario === 'cliente' && user.id_cliente) {
        const cliente = await prisma.cliente.findUnique({
            where: { id_cliente: user.id_cliente },
            select: { contrasena: true }
        })
        if (!cliente || !(await bcrypt.compare(resultado.data.contrasenaActual, cliente.contrasena))) {
            throw createError({ statusCode: 400, message: 'La contraseña actual es incorrecta' })
        }
        await prisma.cliente.update({
            where: { id_cliente: user.id_cliente },
            data: { contrasena: await bcrypt.hash(resultado.data.contrasenaNueva, 10) }
        })
        return { ok: true }
    }

    if (user.tipo_usuario === 'empleado' && user.id_empleado) {
        const empleado = await prisma.empleado.findUnique({
            where: { id_empleado: user.id_empleado },
            select: { contrasena: true }
        })
        if (!empleado || !(await bcrypt.compare(resultado.data.contrasenaActual, empleado.contrasena))) {
            throw createError({ statusCode: 400, message: 'La contraseña actual es incorrecta' })
        }
        await prisma.empleado.update({
            where: { id_empleado: user.id_empleado },
            data: { contrasena: await bcrypt.hash(resultado.data.contrasenaNueva, 10) }
        })
        return { ok: true }
    }

    throw createError({ statusCode: 401, message: 'La sesión no corresponde a una cuenta válida' })
})
