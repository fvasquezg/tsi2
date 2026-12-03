import { z } from 'zod'

const enteroFormulario = z.preprocess((valor) => {
    if (typeof valor === 'string' && valor.trim() !== '') {
        return Number(valor)
    }
    return valor
}, z.number().int())

const claveImagen = z.string().max(7_000_000).nullable().optional()

export const esquemaCategoriaAdmin = z.object({
    nom_categoria: z.string().trim().min(1).max(30)
})

export const esquemaMarcaAdmin = z.object({
    nom_marca: z.string().trim().min(1).max(30),
    archivoBase64: claveImagen
})

export const esquemaProductoAdmin = z.object({
    nom_producto: z.string().trim().min(1).max(50),
    desc_producto: z.preprocess(
        valor => valor === null || valor === undefined ? '' : valor,
        z.string().trim().max(255)
    ),
    stock: enteroFormulario.pipe(z.number().min(0).max(65_535)),
    stock_critico: enteroFormulario.pipe(z.number().min(0).max(65_535)),
    precio_unitario: enteroFormulario.pipe(z.number().min(1).max(2_147_483_647)),
    cod_marca: enteroFormulario.pipe(z.number().min(1).max(127)),
    categorias: z.array(enteroFormulario.pipe(z.number().min(1).max(127)))
        .min(1)
        .max(127)
        .refine(categorias => new Set(categorias).size === categorias.length)
        .refine(categorias => categorias.every(Number.isSafeInteger)),
    archivoBase64: claveImagen
})

const nombresCamposProducto: Record<string, string> = {
    nom_producto: 'nombre',
    desc_producto: 'descripción',
    stock: 'stock',
    stock_critico: 'stock crítico',
    precio_unitario: 'precio unitario',
    cod_marca: 'marca',
    categorias: 'categorías',
    archivoBase64: 'imagen'
}

export function validarProductoAdmin(body: unknown): z.output<typeof esquemaProductoAdmin> {
    const resultado = esquemaProductoAdmin.safeParse(body)
    if (!resultado.success) {
        const campo = resultado.error.issues[0]?.path[0]
        const nombreCampo = typeof campo === 'string'
            ? nombresCamposProducto[campo] ?? 'producto'
            : 'producto'
        const mensaje = campo === 'categorias'
            ? 'Revisa la selección de categorías del producto.'
            : `Revisa el campo ${nombreCampo} del producto.`
        throw createError({ statusCode: 400, message: mensaje })
    }
    return resultado.data
}

const camposEmpleado = {
    correo: z.string().trim().email().max(50),
    nombres: z.string().trim().min(1).max(50),
    ap_paterno: z.string().trim().min(1).max(30),
    ap_materno: z.string().trim().min(1).max(30),
    tipo_cuenta: z.preprocess((valor) => {
        if (typeof valor === 'string' && valor.trim() !== '') {
            return Number(valor)
        }
        return valor
    }, z.union([z.literal(0), z.literal(1)]))
}

const esquemaContrasenaEmpleado = z.string()
    .min(8)
    .max(72)
    .refine(contrasena => Buffer.byteLength(contrasena, 'utf8') <= 72)

export const esquemaCrearEmpleado = z.object({
    ...camposEmpleado,
    contrasena: esquemaContrasenaEmpleado
})

export const esquemaEditarEmpleado = z.object({
    ...camposEmpleado,
    contrasena: z.union([z.literal(''), esquemaContrasenaEmpleado]).optional()
})

export function validarBody<T extends z.ZodType>(
    esquema: T,
    body: unknown,
    mensaje: string
): z.output<T> {
    const resultado = esquema.safeParse(body)
    if (!resultado.success) {
        throw createError({ statusCode: 400, message: mensaje })
    }
    return resultado.data
}

export function validarIdPositivo(valor: string | undefined, mensaje: string): number {
    const id = Number(valor)
    if (!Number.isSafeInteger(id) || id < 1) {
        throw createError({ statusCode: 400, message: mensaje })
    }
    return id
}
