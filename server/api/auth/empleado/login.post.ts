import bcrypt from "bcryptjs";
import { z } from 'zod'

const esquemaLoginEmpleado = z.object({
    correo: z.string().trim().email().max(50),
    contrasena: z.string().min(1)
})

export default defineEventHandler(async (event) => {
    const resultado = esquemaLoginEmpleado.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'Debe ingresar un correo y una contraseña válidos' })
    }

    const correo = resultado.data.correo.toLowerCase()
    const contrasena = resultado.data.contrasena

    //buscar el empleado en la base de datos por correo
    const empleado = await prisma.empleado.findUnique({
        where: { correo },
    });

    //si no se encuentra el empleado
    if (!empleado) {
        throw createError({ statusCode: 401, message: 'Credenciales no validas' });
    }

    // revisar password
    // bcrypt.compare(password que se ingreso en el form, password dentro de la bd)
    const contraValida = await bcrypt.compare(contrasena, empleado.contrasena);
    if (!contraValida) {
        throw createError({ statusCode: 401, message: 'Credenciales no validas' })  
    }

    // revisar que este activa la cuenta
    if (!empleado.activa) {
        throw createError({ statusCode: 403, message: 'Tu cuenta ha sido desactivada.' });
    }

    //guardar sesion con nuxt auth utils
    await setUserSession(event, {
        user: { 
            tipo_usuario: 'empleado',
            id_empleado: empleado.id_empleado,
            correo: empleado.correo,
            nombres: empleado.nombres,
            ap_paterno: empleado.ap_paterno,
            ap_materno: empleado.ap_materno,
            tipo_cuenta: empleado.tipo_cuenta,
            activa: empleado.activa
        }
    });
    return { ok: true };
})