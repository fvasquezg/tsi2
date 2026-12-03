import { z } from 'zod'
import { requireEmpleadoSession } from '../../utils/requireEmpleadoSession'
import { registrarAjusteStock } from '../../utils/ajusteStockTx'
import { validarBody } from '../../utils/validacionesAdmin'

const enteroFormulario = z.preprocess((valor) => {
    if (typeof valor === 'string' && valor.trim() !== '') {
        return Number(valor)
    }
    return valor
}, z.number().int())

const esquemaAjuste = z.object({
    cod_producto: enteroFormulario.pipe(z.number().min(1).max(32_767)),
    tipo: z.enum(['aumento', 'disminucion']),
    cantidad: enteroFormulario.pipe(z.number().min(1).max(32_767)),
    motivo: z.string().trim().min(3).max(50)
})

export default defineEventHandler(async (event) => {
    const idEmpleado = await requireEmpleadoSession(event)
    const datos = validarBody(
        esquemaAjuste,
        await readBody(event),
        'Revisa el producto, tipo, cantidad y motivo del ajuste.'
    )
    const cantidadConSigno = datos.tipo === 'aumento' ? datos.cantidad : -datos.cantidad

    const ajuste = await prisma.$transaction(tx => registrarAjusteStock(tx, {
        cod_producto: datos.cod_producto,
        id_empleado: idEmpleado,
        cantidad: cantidadConSigno,
        motivo: datos.motivo
    }))

    return { ok: true, ajuste }
})
