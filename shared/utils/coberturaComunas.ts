export const COMUNAS_COBERTURA = [
    'El Tabo',
    'Cartagena',
    'San Antonio',
    'Santo Domingo'
] as const

export function normalizarNombreComuna(nombre: string): string {
    return nombre
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ')
        .toLowerCase()
}

export function esComunaPermitida(nombre: string): boolean {
    const normalizado = normalizarNombreComuna(nombre)
    return COMUNAS_COBERTURA.some(comuna =>
        normalizarNombreComuna(comuna) === normalizado
    )
}

export function esSantoDomingo(nombre: string): boolean {
    return normalizarNombreComuna(nombre) === normalizarNombreComuna('Santo Domingo')
}

export function diaSemanaChile(): number {
    const nombre = new Intl.DateTimeFormat('es-CL', {
        timeZone: 'America/Santiago',
        weekday: 'long'
    }).format(new Date()).toLowerCase()

    const dias: Record<string, number> = {
        lunes: 1,
        martes: 2,
        miercoles: 3,
        jueves: 4,
        viernes: 5,
        sabado: 6,
        domingo: 7
    }

    return dias[nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '')] ?? 1
}

export function puedeDespacharComuna(nombre: string, dia = diaSemanaChile(), diaDesde?: number | null, diaHasta?: number | null): boolean {
    if (!esComunaPermitida(nombre)) return false
    if (esSantoDomingo(nombre)) return dia >= 2 && dia <= 4
    if (diaDesde != null && diaHasta != null) return dia >= diaDesde && dia <= diaHasta
    return true
}
