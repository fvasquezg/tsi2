export const TASA_IVA = 19

export function calcularMontosVenta(
    montoProductosConIva: number,
    costoEnvio = 0
): { neto: number; iva: number; total: number } {
    const neto = Math.round(montoProductosConIva * 100 / (100 + TASA_IVA))
    return {
        neto,
        iva: montoProductosConIva - neto,
        total: montoProductosConIva + costoEnvio
    }
}
