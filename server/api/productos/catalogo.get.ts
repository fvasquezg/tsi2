const PRODUCTOS_POR_PAGINA = 40
const ORDENES_VALIDOS: ReadonlySet<string> = new Set(['recomendados', 'nombre', 'precioAsc', 'precioDesc'])

function leerIds(valor: unknown, nombre: string): number[] {
    if (valor === undefined || valor === '') return []

    const valores = Array.isArray(valor) ? valor : [valor]
    const ids: number[] = []

    for (const item of valores) {
        if (typeof item !== 'string') {
            throw createError({ statusCode: 400, message: `El filtro ${nombre} no es válido` })
        }

        for (const texto of item.split(',')) {
            const id = Number(texto)
            if (!texto.trim() || !Number.isSafeInteger(id) || id < 1) {
                throw createError({ statusCode: 400, message: `El filtro ${nombre} no es válido` })
            }
            ids.push(id)
        }
    }

    return [...new Set(ids)]
}

export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    const valorPagina = query.pagina ?? '1'
    if (typeof valorPagina !== 'string' || !/^\d+$/.test(valorPagina)) {
        throw createError({ statusCode: 400, message: 'El número de página no es válido' })
    }

    const paginaSolicitada = Number(valorPagina)
    if (!Number.isSafeInteger(paginaSolicitada) || paginaSolicitada < 1) {
        throw createError({ statusCode: 400, message: 'El número de página no es válido' })
    }

    const valorBusqueda = query.busqueda ?? ''
    if (typeof valorBusqueda !== 'string' || valorBusqueda.length > 100) {
        throw createError({ statusCode: 400, message: 'El texto de búsqueda no es válido' })
    }

    const valorOrden = query.orden ?? 'recomendados'
    if (typeof valorOrden !== 'string' || !ORDENES_VALIDOS.has(valorOrden)) {
        throw createError({ statusCode: 400, message: 'El orden seleccionado no es válido' })
    }

    const marcas = leerIds(query.cod_marcas, 'marca')
    const categorias = leerIds(query.cod_categorias, 'categoría')
    const texto = valorBusqueda.trim()
    const where = {
        activo: true,
        ...(texto
            ? {
                OR: [
                    { nom_producto: { contains: texto } },
                    { desc_producto: { contains: texto } },
                    { marca: { nom_marca: { contains: texto } } },
                    { categorias: { some: { categoria: { nom_categoria: { contains: texto } } } } }
                ]
            }
            : {}),
        ...(marcas.length ? { cod_marca: { in: marcas } } : {}),
        ...(categorias.length ? { categorias: { some: { cod_categoria: { in: categorias } } } } : {})
    }

    const total = await prisma.producto.count({ where })
    const totalPaginas = Math.ceil(total / PRODUCTOS_POR_PAGINA)
    const pagina = Math.min(paginaSolicitada, Math.max(totalPaginas, 1))
    const skip = (pagina - 1) * PRODUCTOS_POR_PAGINA
    const include = {
        marca: true,
        categorias: { include: { categoria: true } }
    }

    if (valorOrden === 'recomendados') {
        const totalConStock = await prisma.producto.count({ where: { ...where, stock: { gt: 0 } } })
        const cantidadDisponibles = Math.max(0, Math.min(PRODUCTOS_POR_PAGINA, totalConStock - skip))
        const productosDisponibles = cantidadDisponibles > 0
            ? await prisma.producto.findMany({
                where: { ...where, stock: { gt: 0 } },
                include,
                orderBy: { cod_producto: 'desc' },
                skip,
                take: cantidadDisponibles
            })
            : []
        const cantidadAgotados = PRODUCTOS_POR_PAGINA - productosDisponibles.length
        const productosAgotados = cantidadAgotados > 0
            ? await prisma.producto.findMany({
                where: { ...where, stock: 0 },
                include,
                orderBy: { cod_producto: 'desc' },
                skip: Math.max(0, skip - totalConStock),
                take: cantidadAgotados
            })
            : []

        return {
            productos: [...productosDisponibles, ...productosAgotados],
            total,
            pagina,
            porPagina: PRODUCTOS_POR_PAGINA,
            totalPaginas
        }
    }

    const productos = await prisma.producto.findMany({
        where,
        include,
        orderBy: valorOrden === 'nombre'
            ? [{ nom_producto: 'asc' }, { cod_producto: 'desc' }]
            : valorOrden === 'precioAsc'
                ? [{ precio_unitario: 'asc' }, { cod_producto: 'desc' }]
                : [{ precio_unitario: 'desc' }, { cod_producto: 'desc' }],
        skip,
        take: PRODUCTOS_POR_PAGINA
    })

    return {
        productos,
        total,
        pagina,
        porPagina: PRODUCTOS_POR_PAGINA,
        totalPaginas
    }
})
