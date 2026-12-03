export interface Cupon {
    cod_cupon: number
    codigo: string
    porcentaje_descuento: number
    activo: boolean
    fecha_limite: string
}

export interface CuponesPaginados {
    cupones: Cupon[]
    total: number
    pagina: number
    porPagina: number
    totalPaginas: number
}
