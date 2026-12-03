import assert from 'node:assert/strict'
import test from 'node:test'
import { calcularMontosVenta } from '../shared/utils/ivaIncluido'

test('desglosa el IVA incluido sin aumentar el precio publicado', () => {
    const desglose = calcularMontosVenta(10_000, 2_500)

    assert.equal(desglose.neto, 8_403)
    assert.equal(desglose.iva, 1_597)
    assert.equal(desglose.neto + desglose.iva, 10_000)
    assert.equal(desglose.total, 12_500)
})

test('el desglose del IVA sigue cuadrando después de un descuento', () => {
    const montoConDescuento = 9_500
    const desglose = calcularMontosVenta(montoConDescuento)

    assert.equal(desglose.neto, 7_983)
    assert.equal(desglose.iva, 1_517)
    assert.equal(desglose.neto + desglose.iva, montoConDescuento)
})
