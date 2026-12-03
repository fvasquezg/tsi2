export default defineNuxtRouteMiddleware(() => {
    const { user } = useUserSession()

    if (user.value?.tipo_usuario !== 'cliente') {
        throw createError({ statusCode: 403, message: 'Solo una cuenta de cliente puede realizar compras.' })
    }
})
