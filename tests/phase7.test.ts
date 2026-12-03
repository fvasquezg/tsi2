import assert from 'node:assert/strict'
import test from 'node:test'

Object.assign(globalThis, {
    createError: (options: { statusCode: number; message: string }) =>
        Object.assign(new Error(options.message), { statusCode: options.statusCode })
})

const { registrarAjusteStock } = await import('../server/utils/ajusteStockTx')
const { guardarImagenCatalogo } = await import('../server/utils/imagenCatalogo')
const { esquemaProductoAdmin, validarProductoAdmin } = await import('../server/utils/validacionesAdmin')

type DatosAjuste = {
    cod_producto: number
    id_empleado: number
    cantidad: number
    motivo: string
}

function crearBaseStock(stockInicial: number, fallaHistorial = false) {
    const base = {
        stock: stockInicial,
        ajustes: [] as DatosAjuste[],
        tx: {
            producto: {
                findUnique: async () => ({ stock: base.stock }),
                updateMany: async (args: {
                    where: { stock: { gte?: number; lte?: number } }
                    data: { stock: { increment: number } }
                }) => {
                    const condicion = args.where.stock
                    if (
                        (condicion.gte !== undefined && base.stock < condicion.gte)
                        || (condicion.lte !== undefined && base.stock > condicion.lte)
                    ) {
                        return { count: 0 }
                    }
                    base.stock += args.data.stock.increment
                    return { count: 1 }
                }
            },
            ajusteStock: {
                create: async (args: { data: DatosAjuste }) => {
                    if (fallaHistorial) {
                        throw new Error('Fallo al registrar el historial')
                    }
                    base.ajustes.push(args.data)
                    return args.data
                }
            }
        }
    }

    return base
}

async function enTransaccionSimulada<T>(
    base: ReturnType<typeof crearBaseStock>,
    operacion: (tx: ReturnType<typeof crearBaseStock>['tx']) => Promise<T>
): Promise<T> {
    const stockAntes = base.stock
    const ajustesAntes = base.ajustes.length
    try {
        return await operacion(base.tx)
    } catch (error: unknown) {
        base.stock = stockAntes
        base.ajustes.length = ajustesAntes
        throw error
    }
}

const ajusteBase: Omit<DatosAjuste, 'cantidad'> = {
    cod_producto: 10,
    id_empleado: 3,
    motivo: 'Recuento de inventario'
}

test('ajustes simultáneos no permiten que el stock quede negativo', async () => {
    const base = crearBaseStock(1)
    const resultados = await Promise.allSettled([
        registrarAjusteStock(base.tx, { ...ajusteBase, cantidad: -1 }),
        registrarAjusteStock(base.tx, { ...ajusteBase, cantidad: -1 })
    ])

    assert.equal(resultados.filter(resultado => resultado.status === 'fulfilled').length, 1)
    assert.equal(base.stock, 0)
    assert.equal(base.ajustes.length, 1)
})

test('ajustes simultáneos no permiten superar el máximo de stock', async () => {
    const base = crearBaseStock(65_534)
    const resultados = await Promise.allSettled([
        registrarAjusteStock(base.tx, { ...ajusteBase, cantidad: 1 }),
        registrarAjusteStock(base.tx, { ...ajusteBase, cantidad: 1 })
    ])

    assert.equal(resultados.filter(resultado => resultado.status === 'fulfilled').length, 1)
    assert.equal(base.stock, 65_535)
    assert.equal(base.ajustes.length, 1)
})

test('un fallo al guardar el historial revierte el ajuste transaccional', async () => {
    const base = crearBaseStock(7, true)

    await assert.rejects(
        enTransaccionSimulada(base, tx => registrarAjusteStock(tx, { ...ajusteBase, cantidad: 3 })),
        /Fallo al registrar el historial/
    )
    assert.equal(base.stock, 7)
    assert.equal(base.ajustes.length, 0)
})

test('el validador de productos rechaza montos fraccionarios y categorías repetidas', () => {
    const datos = {
        nom_producto: 'Alimento',
        desc_producto: '',
        stock: '5',
        stock_critico: 1,
        precio_unitario: 1000,
        cod_marca: 1,
        categorias: [1, 1]
    }

    assert.equal(esquemaProductoAdmin.safeParse(datos).success, false)
    assert.equal(esquemaProductoAdmin.safeParse({ ...datos, categorias: [1], precio_unitario: 1.5 }).success, false)
    assert.equal(esquemaProductoAdmin.safeParse({ ...datos, categorias: [1] }).success, true)
})

test('la validación de producto identifica el campo rechazado', () => {
    const datos = {
        nom_producto: 'Alimento',
        desc_producto: '',
        stock: 5,
        stock_critico: 1,
        precio_unitario: 1000,
        cod_marca: 1,
        categorias: [1]
    }

    assert.throws(
        () => validarProductoAdmin({ ...datos, stock: -1 }),
        /Revisa el campo stock del producto/
    )
    assert.throws(
        () => validarProductoAdmin({ ...datos, categorias: [] }),
        /Revisa la selección de categorías del producto/
    )
})

test('la carga de imágenes rechaza formatos no permitidos y contenido falsificado', async () => {
    const esError400 = (error: unknown) =>
        typeof error === 'object'
        && error !== null
        && 'statusCode' in error
        && error.statusCode === 400

    await assert.rejects(
        guardarImagenCatalogo('data:image/svg+xml;base64,PHN2Zz4=', 'productos'),
        esError400
    )
    await assert.rejects(
        guardarImagenCatalogo('data:image/png;base64,SGVsbG8=', 'marcas'),
        esError400
    )
})
