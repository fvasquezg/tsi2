export default defineEventHandler(async (event) => {
    const { user } = await requireUserSession(event)

    if (user.tipo_usuario === 'cliente' && user.id_cliente) {
        const cliente = await prisma.cliente.findUnique({
            where: { id_cliente: user.id_cliente },
            select: {
                correo: true,
                nombres: true,
                ap_paterno: true,
                ap_materno: true,
                direccion: true,
                cod_comuna: true,
                fono: true,
                comuna: { select: { nom_comuna: true } }
            }
        })

        if (!cliente) {
            throw createError({ statusCode: 404, message: 'No se encontró la cuenta de cliente' })
        }

        return {
            tipo_usuario: 'cliente' as const,
            correo: cliente.correo,
            nombres: cliente.nombres,
            ap_paterno: cliente.ap_paterno,
            ap_materno: cliente.ap_materno,
            direccion: cliente.direccion,
            cod_comuna: cliente.cod_comuna,
            comuna: cliente.comuna.nom_comuna,
            fono: cliente.fono
        }
    }

    if (user.tipo_usuario === 'empleado' && user.id_empleado) {
        const empleado = await prisma.empleado.findUnique({
            where: { id_empleado: user.id_empleado },
            select: {
                correo: true,
                nombres: true,
                ap_paterno: true,
                ap_materno: true,
                tipo_cuenta: true
            }
        })

        if (!empleado) {
            throw createError({ statusCode: 404, message: 'No se encontró la cuenta de empleado' })
        }

        return { tipo_usuario: 'empleado' as const, ...empleado }
    }

    throw createError({ statusCode: 401, message: 'La sesión no corresponde a una cuenta válida' })
})
