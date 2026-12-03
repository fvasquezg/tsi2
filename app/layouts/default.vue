<script setup lang="ts">
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

const route = useRoute();
const { user, clear } = useUserSession();
const { cantidadTotal } = useCarrito()
const toast = useToast()
const cerrandoSesion = ref(false)
const cantidadCarritoVisible = computed(() => cantidadTotal.value > 99 ? '99+' : String(cantidadTotal.value))
const etiquetaCarrito = computed(() => cantidadTotal.value === 0
    ? 'Abrir carrito, vacío'
    : `Abrir carrito, ${cantidadTotal.value} ${cantidadTotal.value === 1 ? 'producto' : 'productos'}`)

// Un link está activo si la ruta coincide exactamente,
// o si estamos dentro de una subruta (ej: /productos/5 activa /productos).
// Para '/' solo cuenta la coincidencia exacta, si no siempre estará activo.
function isActive(to: string): boolean {
    if (to === '/') return route.path === '/'
    return route.path === to || route.path.startsWith(`${to}/`)
}

const navegacion = computed(() => [
    { label: 'Inicio', to: '/' },
    { label: 'Productos', to: '/productos' },
    { label: 'Marcas', to: '/marcas' },
    { label: 'Perros', to: '/productos?categoria=Perros' },
    { label: 'Gatos', to: '/productos?categoria=Gatos' },
    ...(!user.value ? [{ label: 'Login', to: '/login' }] : []),
])

const opcionesGestores = computed(() => {
    const tipoCuenta = user.value?.tipo_usuario === 'empleado' ? user.value.tipo_cuenta : undefined
    if (tipoCuenta !== 0 && tipoCuenta !== 1) return []

    return [
        { label: 'Gestor categorías', to: '/gestorCategorias' },
        { label: 'Gestor marcas', to: '/gestorMarcas' },
        { label: 'Gestor productos', to: '/gestorProductos' },
        { label: 'Gestor cupones', to: '/gestorCupones' },
        { label: 'Gestor stock', to: '/gestorStock' },
        { label: 'Gestor comunas', to: '/gestorComunas' },
        { label: 'Gestor pedidos', to: '/gestorPedidos' },
        { label: 'Gestor clientes', to: '/gestorClientes' },
        ...(tipoCuenta === 1
            ? [{ label: 'Gestor empleados', to: '/gestorEmpleados' }]
            : [])
    ]
})

const gestorActivo = computed(() => opcionesGestores.value.some(opcion => isActive(opcion.to)))

const opcionesInformes = computed(() => {
    if (user.value?.tipo_usuario !== 'empleado' || user.value.tipo_cuenta !== 1) return []

    return [
        { label: 'Informe de ventas', to: '/informes/ventas' },
        { label: 'Informe de pedidos', to: '/informes/pedidos' },
        { label: 'Informe de stock', to: '/informes/stock' }
    ]
})

const informeActivo = computed(() => opcionesInformes.value.some(opcion => isActive(opcion.to)))

// Para logout
async function logout() {
    if (cerrandoSesion.value) return

    cerrandoSesion.value = true
    try {
        await $fetch('/api/auth/logout', { method: 'POST' })
        await clear()
        await navigateTo('/login')
    } catch (error: unknown) {
        console.error('No se pudo cerrar la sesión.', error)
        toast.add({
            color: 'error',
            title: 'No se pudo cerrar la sesión',
            description: getApiErrorMessage(error, 'Intenta nuevamente.')
        })
    } finally {
        cerrandoSesion.value = false
    }
}

const opcionesCuenta = computed(() => [
    [
        { label: 'Mi cuenta', icon: 'i-lucide-user-round', to: '/miCuenta' },
        ...(user.value?.tipo_usuario === 'cliente'
            ? [{ label: 'Mis compras', icon: 'i-lucide-shopping-bag', to: '/misCompras' }]
            : []),
    ],
    [
        { label: 'Cerrar sesión', icon: 'i-lucide-log-out', onSelect: logout },
    ],
])
</script>

<template>
    <!-- NAV BAR -->
    <div class="w-full z-50 bg-navbar sticky top-0 px-6 py-6 shadow-xl">
        <!-- para que solo use el contenido dentro de esto -->
        <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center gap-2 sm:justify-between">
            <!-- TEXTO NAVBAR y para poner logo en caso de que haga falta -->
            <div class="flex flex-col sm:flex-row items-center gap-2 sm:justify-between">
                <img src="~/assets/images/logo.webp" alt="Logo de la empresa" class="w-16">
                <h3 class="text-texto-login-admin font-bold text-lg">PetFood Cartagena</h3>
            </div>
            <div class="flex flex-col gap-5 sm:flex-row items-center">
                <!-- botones para ir a lugares -->
                <nav class="flex flex-wrap items-center justify-center gap-5">
                    <NuxtLink v-for="link in navegacion" :key="link.label" :to="link.to"
                        class="px-3 py-1 rounded-lg text-sm transition-colors" :class="isActive(link.to)
                            ? 'bg-white text-texto-login-admin font-bold'
                            : 'text-texto-login-admin font-semibold hover:bg-white/40'">
                        {{ link.label }}
                    </NuxtLink>
                    <UDropdownMenu v-if="opcionesGestores.length" :items="opcionesGestores"
                        :content="{ align: 'start', side: 'bottom' }" :ui="{
                            content: 'w-56 border-2 border-borde-login-admin bg-white shadow-2xl',
                            item: 'bg-white before:bg-white text-texto data-highlighted:not-data-disabled:text-texto data-highlighted:not-data-disabled:bg-white data-highlighted:not-data-disabled:before:bg-white focus:bg-white focus:text-texto',
                        }">
                        <UButton
                            variant="ghost"
                            trailing-icon="i-lucide-chevron-down"
                            class="rounded-lg px-3 py-1 text-sm transition-colors"
                            :class="gestorActivo
                                ? 'bg-white text-texto-login-admin font-bold'
                                : 'text-texto-login-admin font-semibold hover:bg-white/40'"
                        >
                            Gestores
                        </UButton>
                    </UDropdownMenu>
                    <UDropdownMenu v-if="opcionesInformes.length" :items="opcionesInformes"
                        :content="{ align: 'start', side: 'bottom' }" :ui="{
                            content: 'w-56 border-2 border-borde-login-admin bg-white shadow-2xl',
                            item: 'bg-white before:bg-white text-texto data-highlighted:not-data-disabled:text-texto data-highlighted:not-data-disabled:bg-white data-highlighted:not-data-disabled:before:bg-white focus:bg-white focus:text-texto',
                        }">
                        <UButton
                            variant="ghost"
                            trailing-icon="i-lucide-chevron-down"
                            class="rounded-lg px-3 py-1 text-sm transition-colors"
                            :class="informeActivo
                                ? 'bg-white text-texto-login-admin font-bold'
                                : 'text-texto-login-admin font-semibold hover:bg-white/40'"
                        >
                            Informes
                        </UButton>
                    </UDropdownMenu>
                </nav>
                <UDropdownMenu v-if="user" :items="opcionesCuenta" :content="{ align: 'end', side: 'bottom' }" :ui="{
                    content: 'w-56 border-2 border-borde-login-admin bg-white shadow-2xl',
                    item: 'bg-white before:bg-white text-texto data-highlighted:not-data-disabled:text-texto data-highlighted:not-data-disabled:bg-white data-highlighted:not-data-disabled:before:bg-white focus:bg-white focus:text-texto',
                    itemLeadingIcon: 'text-texto/75 group-data-highlighted:not-group-data-disabled:text-texto',
                    separator: 'border-borde-login-admin',
                }">
                    <UButton variant="ghost" trailing-icon="i-lucide-chevron-down"
                        class="flex h-auto items-center gap-2 rounded-xl border-2 border-borde-login-admin bg-white px-3 py-2 text-left text-texto hover:bg-fondo-login-admin/10 hover:text-texto">
                        <span class="flex flex-col items-start">
                            <span class="font-semibold">{{ user.nombres }} {{ user.ap_paterno }}</span>
                            <span class="text-xs text-subtexto-login-admin">
                                {{ user.tipo_usuario === 'cliente' ? 'Cliente' : user.tipo_cuenta === 1 ?
                                    'Administrador' : 'Empleado' }}
                            </span>
                        </span>
                    </UButton>
                </UDropdownMenu>
                <NuxtLink v-if="user?.tipo_usuario === 'cliente'" to="/carrito" :aria-label="etiquetaCarrito"
                    :title="etiquetaCarrito"
                    class="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-borde-login-admin bg-white text-texto-login-admin shadow-sm transition-colors hover:bg-fondo-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-boton"
                    :class="route.path === '/carrito' ? 'ring-2 ring-boton/50' : ''">
                    <UIcon name="i-lucide-shopping-cart" class="h-6 w-6" />
                    <span v-if="cantidadTotal > 0"
                        class="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold leading-none text-white">
                        {{ cantidadCarritoVisible }}
                    </span>
                </NuxtLink>
            </div>
        </div>
    </div>

    <main class="bg-fondo-general/95 min-h-screen">
        <div class="class= max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 lg:py-12">
            <slot />
        </div>
    </main>

    <footer class="bg-fondo-general py-6 mt-auto bottom-0">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <p class="text-center text-sm text-texto/70">Copyright &copy; 2026 PetFood Cartagena
                <br>Víctor Alfonso Maulen Pávez
                <br>Aconcagua 574, Cartagena, Región de Valparaíso, Chile
                <br>Aviso Legal
            </p>
        </div>
    </footer>

</template>