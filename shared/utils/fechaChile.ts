export function fechaActualChile(): string {
    const partes = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Santiago',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date())

    const anio = partes.find(parte => parte.type === 'year')!.value
    const mes = partes.find(parte => parte.type === 'month')!.value
    const dia = partes.find(parte => parte.type === 'day')!.value

    return `${anio}-${mes}-${dia}`
}
