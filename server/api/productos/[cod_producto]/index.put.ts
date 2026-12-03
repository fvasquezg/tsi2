import { requireEmpleadoSession } from '../../../utils/requireEmpleadoSession'
import { esErrorPrisma } from '../../../utils/erroresPrisma'
import { descartarImagenCatalogo, guardarImagenCatalogo, type ImagenCatalogo } from '../../../utils/imagenCatalogo'
import { esquemaProductoAdmin, validarBody, validarIdPositivo } from '../../../utils/validacionesAdmin'

export default defineEventHandler(async (event) => {
    await requireEmpleadoSession(event)
    const cod_producto = validarIdPositivo(
        getRouterParam(event, 'cod_producto'),
        'Código de producto inválido'
    )
    const datos = validarBody(
        esquemaProductoAdmin,
        await readBody(event),
        'Revisa los datos del producto y selecciona al menos una categoría.'
    )

    let imagenNueva: ImagenCatalogo | null = null
    try {
        imagenNueva = await guardarImagenCatalogo(datos.archivoBase64, 'productos')
        const producto = await prisma.producto.update({
            where: { cod_producto },
            data: {
                nom_producto: datos.nom_producto,
                desc_producto: datos.desc_producto,
                stock: datos.stock,
                stock_critico: datos.stock_critico,
                precio_unitario: datos.precio_unitario,
                cod_marca: datos.cod_marca,
                ...(imagenNueva ? { imagen: imagenNueva.rutaPublica } : {}),
                categorias: {
                    deleteMany: {},
                    create: datos.categorias.map(cod_categoria => ({ cod_categoria }))
                }
            },
            include: {
                marca: true,
                categorias: { include: { categoria: true } }
            }
        })

        return { ok: true, producto }
    } catch (error: unknown) {
        await descartarImagenCatalogo(imagenNueva)
        if (esErrorPrisma(error, 'P2025')) {
            throw createError({ statusCode: 404, message: 'El producto no existe' })
        }
        if (esErrorPrisma(error, 'P2002')) {
            throw createError({ statusCode: 409, message: 'Ya existe un producto con ese nombre' })
        }
        if (esErrorPrisma(error, 'P2003')) {
            throw createError({ statusCode: 400, message: 'La marca o alguna categoría indicada no existe' })
        }
        throw error
    }
})
