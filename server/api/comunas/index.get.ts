import { COMUNAS_COBERTURA } from '#shared/utils/coberturaComunas'

export default defineEventHandler(async () => {
    return await prisma.comunasHabilitadas.findMany({
        where: { nom_comuna: { in: [...COMUNAS_COBERTURA] } },
        orderBy: { nom_comuna: 'asc' }
    })
})
