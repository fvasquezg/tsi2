import { z } from 'zod'
import { requireEmpleadoSession } from '../../utils/requireEmpleadoSession'
import { esErrorPrisma } from '../../utils/erroresPrisma'
import { validarIdPositivo } from '../../utils/validacionesAdmin'

const esquemaCliente = z.object({
    correo: z.string().trim().email().max(50),
    nombres: z.string().trim().min(1).max(50),
    ap_paterno: z.string().trim().min(1).max(30),
    ap_materno: z.string().trim().min(1).max(30),
    direccion: z.string().trim().min(1).max(100),
    cod_comuna: z.number().int().positive(),
    fono: z.string().trim().min(1).max(12),
    activa: z.boolean()
})

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const idCliente = validarIdPositivo(
        getRouterParam(event, 'id_cliente'),
        'Código de cliente inválido.'
    )
    const resultado = esquemaCliente.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'Revisa el correo y los datos del cliente.' })
    }
    const datos = resultado.data

    const comuna = await prisma.comunasHabilitadas.findUnique({
        where: { cod_comuna: datos.cod_comuna },
        select: { cod_comuna: true }
    })
    if (!comuna) {
        throw createError({ statusCode: 400, message: 'Selecciona una comuna válida.' })
    }

    try {
        const cliente = await prisma.cliente.update({
            where: { id_cliente: idCliente },
            data: datos,
            omit: { contrasena: true }
        })
        return { ok: true, cliente }
    } catch (error: unknown) {
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'No se encontró el cliente.' })
        }
        if (esErrorPrisma(error, 'P2002')) {
            throw createError({ statusCode: 409, message: 'Ya existe un cliente con ese correo.' })
        }
        throw error
    }
})
