export default defineEventHandler(async () => {
    return await prisma.cupon.findMany({
        orderBy: { codigo: 'asc' }
    })
})
