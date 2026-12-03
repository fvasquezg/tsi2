import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'
import { esErrorPrisma } from '../../../utils/erroresPrisma'
import { descartarImagenCatalogo, guardarImagenCatalogo, type ImagenCatalogo } from '../../../utils/imagenCatalogo'
import { esquemaMarcaAdmin, validarBody, validarIdPositivo } from '../../../utils/validacionesAdmin'

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const cod_marca = validarIdPositivo(
        getRouterParam(event, 'cod_marca'),
        'Código de marca inválido'
    )
    const datos = validarBody(
        esquemaMarcaAdmin,
        await readBody(event),
        'El nombre debe tener entre 1 y 30 caracteres y la imagen no puede superar el tamaño permitido.'
    )

    let imagenNueva: ImagenCatalogo | null = null
    try {
        imagenNueva = await guardarImagenCatalogo(datos.archivoBase64, 'marcas')
        const marca = await prisma.marca.update({
            where: { cod_marca },
            data: {
                nom_marca: datos.nom_marca,
                ...(imagenNueva ? { imagen: imagenNueva.rutaPublica } : {})
            }
        })
        return { ok: true, marca }
    } catch (error: unknown) {
        await descartarImagenCatalogo(imagenNueva)
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'La marca no existe' })
        }
        if (esErrorPrisma(error, 'P2002')) {
            throw createError({ statusCode: 409, message: 'Ya existe una marca con ese nombre' })
        }
        throw error
    }
})
