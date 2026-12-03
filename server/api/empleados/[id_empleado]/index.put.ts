import bcrypt from 'bcryptjs'
import { requireAdminSession } from '../../../utils/requireAdminSession'
import { esErrorPrisma } from '../../../utils/erroresPrisma'
import { esquemaEditarEmpleado, validarBody, validarIdPositivo } from '../../../utils/validacionesAdmin'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const id_empleado = validarIdPositivo(
        getRouterParam(event, 'id_empleado'),
        'Código de empleado inválido'
    )
    const datos = validarBody(
        esquemaEditarEmpleado,
        await readBody(event),
        'Revisa el correo y los datos del empleado. La contraseña nueva debe tener entre 8 y 72 caracteres.'
    )
    const contrasenaHash = datos.contrasena
        ? await bcrypt.hash(datos.contrasena, 10)
        : undefined

    try {
        const empleado = await prisma.empleado.update({
            where: { id_empleado },
            data: {
                correo: datos.correo,
                nombres: datos.nombres,
                ap_paterno: datos.ap_paterno,
                ap_materno: datos.ap_materno,
                tipo_cuenta: datos.tipo_cuenta,
                ...(contrasenaHash ? { contrasena: contrasenaHash } : {})
            },
            omit: { contrasena: true }
        })
        return { ok: true, empleado }
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'El empleado no existe' })
        }
        if (esErrorPrisma(error, 'P2002')) {
            throw createError({ statusCode: 409, message: 'Ya existe un empleado con ese correo' })
        }
        throw error
    }
})
