import bcrypt from 'bcryptjs'
import { requireAdminSession } from '../../utils/requireAdminSession'
import { esErrorPrisma } from '../../utils/erroresPrisma'
import { esquemaCrearEmpleado, validarBody } from '../../utils/validacionesAdmin'

export default defineEventHandler(async (event) => {
    await requireAdminSession(event)
    const datos = validarBody(
        esquemaCrearEmpleado,
        await readBody(event),
        'Revisa el correo, los datos del empleado y la contraseña (8 a 72 caracteres).'
    )
    const contrasenaHash = await bcrypt.hash(datos.contrasena, 10)

    try {
        const empleado = await prisma.empleado.create({
            data: {
                correo: datos.correo,
                nombres: datos.nombres,
                ap_paterno: datos.ap_paterno,
                ap_materno: datos.ap_materno,
                contrasena: contrasenaHash,
                tipo_cuenta: datos.tipo_cuenta
            },
            omit: { contrasena: true }
        })
        return { ok: true, empleado }
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2002')) {
            throw createError({ statusCode: 409, message: 'Ya existe un empleado con ese correo' })
        }
        throw error
    }
})
