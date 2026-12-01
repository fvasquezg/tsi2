import bcrypt from 'bcryptjs'
import { z } from 'zod'

const esquemaLogin = z.object({
    correo: z.string().trim().email().max(50),
    contrasena: z.string().min(1)
})

export default defineEventHandler(async (event) => {
    const resultado = esquemaLogin.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'Debe ingresar un correo y una contraseña válidos' })
    }

    const correo = resultado.data.correo.toLowerCase()
    const cliente = await prisma.cliente.findUnique({ where: { correo } })

    if (!cliente || !(await bcrypt.compare(resultado.data.contrasena, cliente.contrasena))) {
        throw createError({ statusCode: 401, message: 'Correo o contraseña incorrectos' })
    }

    if (!cliente.activa) {
        throw createError({ statusCode: 403, message: 'Tu cuenta ha sido desactivada.' })
    }

    await setUserSession(event, {
        user: {
            tipo_usuario: 'cliente',
            id_cliente: cliente.id_cliente,
            correo: cliente.correo,
            nombres: cliente.nombres,
            ap_paterno: cliente.ap_paterno,
            ap_materno: cliente.ap_materno,
            activa: cliente.activa
        }
    })

    return { ok: true }
})
