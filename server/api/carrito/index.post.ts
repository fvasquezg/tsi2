import { z } from 'zod'
import { requireClienteSession } from '../../utils/requireClienteSession'

const esquemaAgregar = z.object({
    cod_producto: z.number().int().positive()
})

const CANTIDAD_MAXIMA = 255

export default defineEventHandler(async (event) => {
    const idCliente = await requireClienteSession(event)
    const resultado = esquemaAgregar.safeParse(await readBody(event))
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: 'El producto que se quiere agregar no es válido.' })
    }

    try {
        const registro = await prisma.$transaction(async (tx) => {
            const producto = await tx.producto.findUnique({
                where: { cod_producto: resultado.data.cod_producto },
                select: {
                    cod_producto: true,
                    activo: true,
                    stock: true
                }
            })

            if (!producto || !producto.activo) {
                throw createError({ statusCode: 404, message: 'No se encontró un producto disponible.' })
            }

            const limite = Math.min(producto.stock, CANTIDAD_MAXIMA)
            if (limite < 1) {
                throw createError({ statusCode: 409, message: 'El producto está agotado.' })
            }

            const clave = {
                id_cliente_cod_producto: {
                    id_cliente: idCliente,
                    cod_producto: producto.cod_producto
                }
            }
            const existente = await tx.carrito.findUnique({ where: clave })

            if (existente) {
                const actualizacion = await tx.carrito.updateMany({
                    where: {
                        id_cliente: idCliente,
                        cod_producto: producto.cod_producto,
                        cantidad: { lt: limite }
                    },
                    data: { cantidad: { increment: 1 } }
                })

                if (!actualizacion.count) {
                    throw createError({ statusCode: 409, message: 'No puedes agregar más unidades que las disponibles.' })
                }
            } else {
                await tx.carrito.create({
                    data: {
                        id_cliente: idCliente,
                        cod_producto: producto.cod_producto,
                        cantidad: 1
                    }
                })
            }

            return tx.carrito.findUniqueOrThrow({
                where: clave,
                include: {
                    producto: {
                        select: {
                            cod_producto: true,
                            nom_producto: true,
                            precio_unitario: true,
                            imagen: true,
                            stock: true
                        }
                    }
                }
            })
        })

        return { ...registro.producto, cantidad: registro.cantidad }
    } catch (error: unknown) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
            throw createError({ statusCode: 409, message: 'El carrito cambió al mismo tiempo. Intenta agregar el producto nuevamente.' })
        }
        throw error
    }
})
