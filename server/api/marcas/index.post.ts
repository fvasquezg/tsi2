import { requireEmpleadoSession } from '../../utils/requireEmpleadoSession'
import { esErrorPrisma } from '../../utils/erroresPrisma'
import { descartarImagenCatalogo, guardarImagenCatalogo, type ImagenCatalogo } from '../../utils/imagenCatalogo'
import { esquemaMarcaAdmin, validarBody } from '../../utils/validacionesAdmin'

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const datos = validarBody(
        esquemaMarcaAdmin,
        await readBody(event),
        'El nombre debe tener entre 1 y 30 caracteres y la imagen no puede superar el tamaño permitido.'
    )

    let imagenNueva: ImagenCatalogo | null = null
    try {
        imagenNueva = await guardarImagenCatalogo(datos.archivoBase64, 'marcas')
        const marca = await prisma.marca.create({
            data: {
                nom_marca: datos.nom_marca,
                imagen: imagenNueva?.rutaPublica ?? null
            }
        })
        return { ok: true, marca }
    } catch (error: unknown) {
        await descartarImagenCatalogo(imagenNueva)
        if (esErrorPrisma(error, 'P2002')) {
            throw createError({ statusCode: 409, message: 'Ya existe una marca con ese nombre' })
        }
        throw error
    }
})
