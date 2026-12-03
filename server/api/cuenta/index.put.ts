import { z } from 'zod'
import { esComunaPermitida } from '#shared/utils/coberturaComunas'

const esquemaCliente = z.object({
    correo: z.string().trim().email('El correo no es válido').max(50).transform((correo) => correo.toLowerCase()),
    nombres: z.string().trim().min(1, 'Debe ingresar sus nombres').max(50),
    ap_paterno: z.string().trim().min(1, 'Debe ingresar su apellido paterno').max(30),
    ap_materno: z.string().trim().min(1, 'Debe ingresar su apellido materno').max(30),
    direccion: z.string().trim().min(1, 'Debe ingresar su dirección').max(100),
    cod_comuna: z.number().int().positive('Debe seleccionar una comuna'),
    fono: z.string().trim().min(1, 'Debe ingresar su teléfono').max(12)
})

const esquemaEmpleado = z.object({
    correo: z.string().trim().email('El correo no es válido').max(50).transform((correo) => correo.toLowerCase()),
    nombres: z.string().trim().min(1, 'Debe ingresar sus nombres').max(50),
    ap_paterno: z.string().trim().min(1, 'Debe ingresar su apellido paterno').max(30),
    ap_materno: z.string().trim().min(1, 'Debe ingresar su apellido materno').max(30)
})

function esErrorPrisma(error: unknown, codigo: string): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

export default defineEventHandler(async (event) => {
    const session = await requireUserSession(event)
    const body = await readBody(event)

    if (session.user.tipo_usuario === 'cliente' && session.user.id_cliente) {
        const resultado = esquemaCliente.safeParse(body)
        if (!resultado.success) {
            throw createError({ statusCode: 400, message: resultado.error.issues[0]?.message ?? 'Los datos no son válidos' })
        }

        const comuna = await prisma.comunasHabilitadas.findUnique({
            where: { cod_comuna: resultado.data.cod_comuna },
            select: { activa: true, nom_comuna: true }
        })
        if (!comuna?.activa) {
            throw createError({ statusCode: 400, message: 'Debe seleccionar una comuna habilitada' })
        }
        if (!esComunaPermitida(comuna.nom_comuna)) {
            throw createError({ statusCode: 400, message: 'La comuna seleccionada no pertenece a la cobertura habilitada' })
        }

        try {
            const cliente = await prisma.cliente.update({
                where: { id_cliente: session.user.id_cliente },
                data: resultado.data,
                select: { correo: true, nombres: true, ap_paterno: true, ap_materno: true }
            })
            await setUserSession(event, {
                user: { ...session.user, ...cliente }
            })
            return { ok: true }
        } catch (error: unknown) {
            if (esErrorPrisma(error, 'P2002')) {
                throw createError({ statusCode: 409, message: 'Ya existe una cuenta con ese correo' })
            }
            throw error
        }
    }

    if (session.user.tipo_usuario === 'empleado' && session.user.id_empleado) {
        const resultado = esquemaEmpleado.safeParse(body)
        if (!resultado.success) {
            throw createError({ statusCode: 400, message: resultado.error.issues[0]?.message ?? 'Los datos no son válidos' })
        }

        try {
            const empleado = await prisma.empleado.update({
                where: { id_empleado: session.user.id_empleado },
                data: resultado.data,
                select: { correo: true, nombres: true, ap_paterno: true, ap_materno: true }
            })
            await setUserSession(event, {
                user: { ...session.user, ...empleado }
            })
            return { ok: true }
        } catch (error: unknown) {
            if (esErrorPrisma(error, 'P2002')) {
                throw createError({ statusCode: 409, message: 'Ya existe una cuenta con ese correo' })
            }
            throw error
        }
    }

    throw createError({ statusCode: 401, message: 'La sesión no corresponde a una cuenta válida' })
})
