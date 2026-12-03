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

export function puedeDespacharComuna(
    diaDesde?: number | null,
    diaHasta?: number | null,
    dia = diaSemanaChile()
): boolean {
    if (diaDesde == null && diaHasta == null) return true
    if (diaDesde == null || diaHasta == null) return false
    return dia >= diaDesde && dia <= diaHasta
}
