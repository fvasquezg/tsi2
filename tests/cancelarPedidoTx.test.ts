import assert from 'node:assert/strict'
import test from 'node:test'

Object.assign(globalThis, {
    createError: (options: { statusCode: number; message: string }) =>
        Object.assign(new Error(options.message), { statusCode: options.statusCode })
})

const { cancelarPedidoTx } = await import('../server/utils/cancelarPedidoTx')
const { validarFiltrosPedidos } = await import('../server/utils/filtrosPedidos')

function crearTransaccion(estadoInicial: number) {
    const base = {
        estado: estadoInicial,
        stock: new Map([[10, 4], [11, 0]]),
        ajustes: [] as { cod_producto: number; cantidad: number; motivo: string }[],
        detalles: [
            { cod_producto: 10, cantidad: 2 },
            { cod_producto: 11, cantidad: 1 }
        ],
        tx: {
            venta: {
                findUnique: async () => ({ estado: base.estado, detalles: base.detalles }),
                updateMany: async (args: { where: { estado: number }; data: { estado: number } }) => {
                    if (base.estado !== args.where.estado) return { count: 0 }
                    base.estado = args.data.estado
                    return { count: 1 }
                }
            },
            producto: {
                findUnique: async (args: { where: { cod_producto: number } }) => {
                    const stock = base.stock.get(args.where.cod_producto)
                    return stock === undefined ? null : { stock }
                },
                updateMany: async (args: {
                    where: { cod_producto: number; stock: { gte?: number; lte?: number } }
                    data: { stock: { increment: number } }
                }) => {
                    const actual = base.stock.get(args.where.cod_producto)
                    if (actual === undefined) return { count: 0 }
                    const condicion = args.where.stock
                    if (
                        (condicion.gte !== undefined && actual < condicion.gte)
                        || (condicion.lte !== undefined && actual > condicion.lte)
                    ) {
                        return { count: 0 }
                    }
                    base.stock.set(args.where.cod_producto, actual + args.data.stock.increment)
                    return { count: 1 }
                }
            },
            ajusteStock: {
                create: async (args: {
                    data: { cod_producto: number; cantidad: number; motivo: string }
                }) => {
                    base.ajustes.push(args.data)
                    return args.data
                }
            }
        }
    }

    return base
}

test('cancelar pedido devuelve el stock y no repite los ajustes', async () => {
    const base = crearTransaccion(1)

    const resultado = await cancelarPedidoTx(base.tx, 42, 3)
    assert.deepEqual(resultado, { cod_venta: 42, estado: 5 })
    assert.equal(base.estado, 5)
    assert.equal(base.stock.get(10), 6)
    assert.equal(base.stock.get(11), 1)
    assert.equal(base.ajustes.length, 2)

    await cancelarPedidoTx(base.tx, 42, 3)
    assert.equal(base.stock.get(10), 6)
    assert.equal(base.ajustes.length, 2)
})

test('no permite cancelar pedidos ya entregados o devueltos', async () => {
    const base = crearTransaccion(3)

    await assert.rejects(
        cancelarPedidoTx(base.tx, 42, 3),
        error => typeof error === 'object' && error !== null && 'statusCode' in error && error.statusCode === 409
    )
    assert.equal(base.estado, 3)
    assert.equal(base.stock.get(10), 4)
    assert.equal(base.ajustes.length, 0)
})

test('el filtro operativo oculta pedidos cancelados por defecto y permite consultarlos', () => {
    assert.deepEqual(validarFiltrosPedidos({}).where, { estado: { not: 5 } })
    assert.deepEqual(validarFiltrosPedidos({ estado: '5' }).where, { estado: 5 })
})
