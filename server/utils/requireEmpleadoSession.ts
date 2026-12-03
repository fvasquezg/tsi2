import type { H3Event } from 'h3'

export async function requireEmpleadoSession(event: H3Event): Promise<number> {
    const { user } = await requireUserSession(event)

    if (
        user.tipo_usuario !== 'empleado'
        || typeof user.id_empleado !== 'number'
        || (user.tipo_cuenta !== 0 && user.tipo_cuenta !== 1)
    ) {
        throw createError({ statusCode: 403, message: 'Solo empleados y administradores pueden realizar esta acción.' })
    }

    const empleado = await prisma.empleado.findUnique({
        where: { id_empleado: user.id_empleado },
        select: { activa: true }
    })

    if (!empleado?.activa) {
        await clearUserSession(event)
        throw createError({ statusCode: 403, message: 'Tu cuenta está desactivada.' })
    }

    return user.id_empleado
}
