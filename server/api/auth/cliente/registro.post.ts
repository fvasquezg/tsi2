import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { esComunaPermitida } from '#shared/utils/coberturaComunas'

const esquemaRegistro = z.object({
    correo: z.string().trim().email('Debe ingresar un email válido.').max(50, 'El correo supera el largo permitido.'),
    nombres: z.string().trim().min(1, 'Debe ingresar sus nombres.').max(50),
    ap_paterno: z.string().trim().min(1, 'Debe ingresar su apellido paterno.').max(30),
    ap_materno: z.string().trim().min(1, 'Debe ingresar su apellido materno.').max(30),
    direccion: z.string().trim().min(1, 'Debe ingresar su dirección.').max(100),
    cod_comuna: z.number().int().positive('Debe seleccionar una comuna.'),
    fono: z.string().trim().min(1, 'Debe ingresar su teléfono.').max(12),
    contrasena: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.')
})

export default defineEventHandler(async (event) => {
    const resultado = esquemaRegistro.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: resultado.error.issues[0]?.message ?? 'Los datos del registro no son válidos' })
    }

    const datos = resultado.data
    const correo = datos.correo.toLowerCase()
    const comuna = await prisma.comunasHabilitadas.findUnique({
        where: { cod_comuna: datos.cod_comuna },
        select: { activa: true, nom_comuna: true }
    })

    if (!comuna?.activa) {
        throw createError({ statusCode: 400, message: 'Debe seleccionar una comuna habilitada' })
    }
    if (!esComunaPermitida(comuna.nom_comuna)) {
        throw createError({ statusCode: 400, message: 'La comuna seleccionada no pertenece a la cobertura habilitada' })
    }

    const contrasena = await bcrypt.hash(datos.contrasena, 10)

    try {
        const cliente = await prisma.cliente.create({
            data: {
                correo,
                nombres: datos.nombres,
                ap_paterno: datos.ap_paterno,
                ap_materno: datos.ap_materno,
                direccion: datos.direccion,
                cod_comuna: datos.cod_comuna,
                fono: datos.fono,
                contrasena
            }
        })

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
    } catch (error: unknown) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
            throw createError({ statusCode: 409, message: 'Ya existe una cuenta con ese correo' })
        }
        throw error
    }
})
