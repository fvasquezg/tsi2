import bcrypt from "bcryptjs";

export default defineEventHandler(async (event) => {
    //para el correo y contraseña que se envia en el form
    const { correo, contrasena } = await readBody(event);
    
    //para ver si se escribio el correo y la contraseña
    if (!correo || !contrasena) {
        throw createError({ statusCode: 401, message: 'Credenciales no validas' });
    }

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