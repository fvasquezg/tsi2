import { fechaActualChile } from '#shared/utils/fechaChile'

export function validarDatosCupon(body: unknown) {
    if (typeof body !== 'object' || body === null) {
        throw createError({ statusCode: 400, message: 'Los datos del cupón no son válidos' })
    }

    const datos = body as Record<string, unknown>
    const codigo = typeof datos.codigo === 'string' ? datos.codigo.trim() : ''
    const porcentaje = Number(datos.porcentaje_descuento)
    const fechaLimite = typeof datos.fecha_limite === 'string' ? datos.fecha_limite : ''

    if (!codigo || codigo.length > 20) {
        throw createError({ statusCode: 400, message: 'El código debe tener entre 1 y 20 caracteres' })
    }

    if (!Number.isSafeInteger(porcentaje) || porcentaje < 1 || porcentaje > 100) {
        throw createError({ statusCode: 400, message: 'El descuento debe ser un número entero entre 1 y 100' })
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaLimite)) {
        throw createError({ statusCode: 400, message: 'Debe ingresar una fecha límite válida' })
    }

    const fecha = new Date(`${fechaLimite}T00:00:00.000Z`)
    if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== fechaLimite) {
        throw createError({ statusCode: 400, message: 'Debe ingresar una fecha límite válida' })
    }

    if (fechaLimite < fechaActualChile()) {
        throw createError({ statusCode: 400, message: 'La fecha límite no puede ser anterior a hoy' })
    }

    return {
        codigo,
        porcentaje_descuento: porcentaje,
        fecha_limite: fecha
    }
}
