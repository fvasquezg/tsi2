<script setup lang="ts">
import { calcularMontosVenta } from '#shared/utils/ivaIncluido'
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

const { user } = useUserSession()
const { items, cantidadTotal, subtotal, cambiarCantidad, quitar, vaciar, cargar, listo, cargando, actualizando, errorCarga } = useCarrito()
const toast = useToast()

const esCliente = computed(() => user.value?.tipo_usuario === 'cliente')
const ivaIncluido = computed(() => calcularMontosVenta(subtotal.value).iva)

function formatearPrecio(valor: number): string {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        maximumFractionDigits: 0
    }).format(valor)
}

async function ejecutarAccion(accion: () => Promise<unknown>) {
    try {
        await accion()
    } catch (error) {
        console.error('No se pudo actualizar el carrito.', error)
        toast.add({
            color: 'error',
            title: 'No se pudo actualizar el carrito',
            description: getApiErrorMessage(error, 'Intenta nuevamente.')
        })
    }
}
</script>

<template>
    <section class="space-y-6">
        <header class="border-b-2 border-fondo-login pb-4">
            <h1 class="text-2xl font-extrabold tracking-tight text-texto-login-admin">Mi carrito</h1>
            <p v-if="esCliente" class="mt-1 text-sm text-texto/70">
                {{ cantidadTotal }} {{ cantidadTotal === 1 ? 'producto' : 'productos' }}
            </p>
        </header>

        <div v-if="!esCliente" class="rounded-2xl border border-fondo-login bg-white px-6 py-14 text-center shadow-sm">
            <h2 class="text-lg font-bold text-texto-login-admin">Carrito disponible solo para clientes</h2>
            <p class="mt-1 text-sm text-texto/70">
                {{ user ? 'Las cuentas de empleado y administrador pueden revisar productos, pero no comprar.' : 'Inicia sesión con una cuenta de cliente para usar el carrito.' }}
            </p>
            <NuxtLink v-if="!user" to="/login"
                class="mt-5 inline-flex rounded-lg bg-boton px-5 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover">
                Iniciar sesión
            </NuxtLink>
            <NuxtLink v-else to="/productos"
                class="mt-5 inline-flex rounded-lg bg-boton px-5 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover">
                Volver a productos
            </NuxtLink>
        </div>

        <div v-else-if="errorCarga" class="rounded-2xl border border-fondo-login bg-white px-6 py-14 text-center shadow-sm">
            <h2 class="text-lg font-bold text-texto-login-admin">No se pudo cargar el carrito</h2>
            <p class="mt-1 text-sm text-texto/70">{{ errorCarga }}</p>
            <button type="button"
                class="mt-5 rounded-lg bg-boton px-5 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover"
                @click="cargar">
                Reintentar
            </button>
        </div>

        <div v-else-if="cargando || !listo"
            class="rounded-2xl border border-fondo-login bg-white p-12 text-center text-texto/70">
            Cargando carrito...
        </div>

        <div v-else-if="items.length === 0" class="rounded-2xl border border-fondo-login bg-white px-6 py-14 text-center shadow-sm">
            <UIcon name="i-lucide-shopping-cart" class="mx-auto h-10 w-10 text-texto/50" />
            <h2 class="mt-4 text-lg font-bold text-texto-login-admin">Tu carrito está vacío</h2>
            <p class="mt-1 text-sm text-texto/70">Explora el catálogo y agrega los productos que necesitas.</p>
            <NuxtLink to="/productos"
                class="mt-5 inline-flex rounded-lg bg-boton px-5 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover">
                Ver productos
            </NuxtLink>
        </div>

        <div v-else class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div class="space-y-3">
                <article v-for="item in items" :key="item.cod_producto"
                    class="flex flex-col gap-4 rounded-xl border border-fondo-login bg-white p-4 sm:flex-row sm:items-center">
                    <img :src="item.imagen || '/img/default.jpg'" :alt="item.nom_producto"
                        class="h-24 w-full object-contain sm:w-28">

                    <div class="min-w-0 flex-1">
                        <h2 class="font-bold text-texto-login-admin">{{ item.nom_producto }}</h2>
                        <p class="mt-1 text-sm text-texto/70">{{ formatearPrecio(item.precio_unitario) }} por unidad</p>
                        <p class="mt-1 text-xs text-texto/60">Disponibles: {{ item.stock }}</p>
                        <p v-if="item.cantidad > Math.min(item.stock, 255)" class="mt-1 text-sm font-semibold text-amber-800">
                            El stock cambió. Reduce la cantidad para continuar.
                        </p>
                    </div>

                    <div class="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                        <div class="flex items-center gap-2">
                            <button type="button" :disabled="item.cantidad <= 1 || actualizando"
                                :aria-label="`Disminuir cantidad de ${item.nom_producto}`"
                                class="flex h-9 w-9 items-center justify-center rounded-lg border border-fondo-login font-bold text-texto disabled:cursor-not-allowed disabled:opacity-40"
                                @click="ejecutarAccion(() => cambiarCantidad(item.cod_producto, item.cantidad - 1))">
                                −
                            </button>
                            <span class="min-w-8 text-center font-semibold" aria-live="polite">{{ item.cantidad }}</span>
                            <button type="button" :disabled="item.cantidad >= Math.min(item.stock, 255) || actualizando"
                                :aria-label="`Aumentar cantidad de ${item.nom_producto}`"
                                class="flex h-9 w-9 items-center justify-center rounded-lg border border-fondo-login font-bold text-texto disabled:cursor-not-allowed disabled:opacity-40"
                                @click="ejecutarAccion(() => cambiarCantidad(item.cod_producto, item.cantidad + 1))">
                                +
                            </button>
                        </div>
                        <p class="font-extrabold text-texto-login-admin">
                            {{ formatearPrecio(item.precio_unitario * item.cantidad) }}
                        </p>
                        <button type="button" :disabled="actualizando"
                            class="text-sm font-semibold text-red-700 underline underline-offset-2 hover:text-red-900 disabled:opacity-50"
                            @click="ejecutarAccion(() => quitar(item.cod_producto))">
                            Quitar
                        </button>
                    </div>
                </article>

                <button type="button" :disabled="actualizando"
                    class="text-sm font-semibold text-texto-login-admin underline decoration-boton decoration-2 underline-offset-4 disabled:opacity-50"
                    @click="ejecutarAccion(vaciar)">
                    Vaciar carrito
                </button>
            </div>

            <aside class="space-y-4 rounded-xl border border-fondo-login bg-white p-5">
                <h2 class="text-lg font-bold text-texto-login-admin">Resumen</h2>
                <div class="flex justify-between border-t border-fondo-login pt-4 text-lg font-extrabold text-texto-login-admin">
                    <span>Productos (IVA incluido)</span>
                    <span>{{ formatearPrecio(subtotal) }}</span>
                </div>
                <div class="flex justify-between gap-4 text-sm text-texto/70">
                    <span>IVA incluido (19%, informativo)</span>
                    <span>{{ formatearPrecio(ivaIncluido) }}</span>
                </div>
                <p class="text-sm leading-relaxed text-texto/70">
                    Elige despacho o retiro y revisa el total final en el siguiente paso.
                </p>
                <UButton
                    :disabled="items.some(item => item.cantidad > Math.min(item.stock, 255)) || actualizando"
                    class="w-full justify-center rounded-lg bg-boton px-4 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover disabled:opacity-50"
                    @click="navigateTo('/checkout')"
                >
                    Continuar
                </UButton>
                <NuxtLink to="/productos"
                    class="inline-flex w-full justify-center rounded-lg bg-boton px-4 py-2.5 text-center font-bold text-texto-login-admin transition-colors hover:bg-boton-hover">
                    Seguir comprando
                </NuxtLink>
            </aside>
        </div>
    </section>
</template>
