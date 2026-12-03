import type { H3Event } from 'h3'

export async function requireAdminSession(event: H3Event): Promise<number> {
    const idEmpleado = await requireEmpleadoSession(event)
    const { user } = await requireUserSession(event)

    if (user.tipo_cuenta !== 1) {
        throw createError({ statusCode: 403, message: 'Solo administradores pueden realizar esta acción.' })
    }

    return idEmpleado
}
