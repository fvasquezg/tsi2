<script setup lang="ts">
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'
import { calcularMontosVenta } from '#shared/utils/ivaIncluido'

definePageMeta({
    middleware: ['cliente']
})

type EstadoCompra = 1 | 2 | 3 | 4 | 5

type CompraDetalle = {
    cod_venta: number
    fecha: string
    total_neto: number
    iva: number
    total: number
    estado: EstadoCompra
    metodo_pago: number
    tipo_entrega: number
    cupon: {
        codigo: string
        porcentaje_descuento: number
    } | null
    envio: {
        direccion_venta: string
        cod_comuna: number
        costo_envio: number
        comuna: { nom_comuna: string }
    } | null
    detalles: Array<{
        cantidad: number
        precio_unitario: number
        subtotal: number
        producto: { nom_producto: string }
    }>
}

const route = useRoute()
const codVenta = computed(() => encodeURIComponent(String(route.params.cod_venta ?? '')))
const { data: compra, pending: cargando, error, refresh } =
    await useFetch<CompraDetalle>(() => `/api/ventas/${codVenta.value}`)

const estadosSeguimiento = [
    { value: 1, label: 'Preparando' },
    { value: 2, label: 'En reparto' },
    { value: 3, label: 'Entregado' }
] as const

const subtotalProductos = computed(() =>
    compra.value?.detalles.reduce((total, detalle) => total + detalle.subtotal, 0) ?? 0
)
const descuento = computed(() => compra.value?.cupon
    ? Math.round(subtotalProductos.value * compra.value.cupon.porcentaje_descuento / 100)
    : 0)
const costoEnvio = computed(() => compra.value?.envio?.costo_envio ?? 0)
const montoIva = computed(() =>
    calcularMontosVenta(subtotalProductos.value - descuento.value).iva
)

function formatearPrecio(valor: number): string {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        maximumFractionDigits: 0
    }).format(valor)
}

function formatearFecha(fecha: string): string {
    return new Intl.DateTimeFormat('es-CL', {
        timeZone: 'UTC',
        dateStyle: 'long'
    }).format(new Date(fecha))
}

function estadoCompra(estado: number): string {
    return ({
        1: 'Preparando',
        2: 'En reparto',
        3: 'Entregado',
        4: 'Devuelto',
        5: 'Cancelado'
    } as Record<number, string>)[estado] ?? 'Estado desconocido'
}

function metodoPagoTexto(metodo: number): string {
    return ({
        1: 'Débito',
        2: 'Crédito',
        3: 'Transferencia',
        4: 'Efectivo'
    } as Record<number, string>)[metodo] ?? 'No especificado'
}
</script>

<template>
    <section class="mx-auto max-w-4xl space-y-6">
        <NuxtLink to="/misCompras" class="inline-flex items-center gap-2 font-semibold text-texto-login-admin underline">
            <UIcon name="i-lucide-arrow-left" />
            Volver a mis compras
        </NuxtLink>

        <div v-if="cargando" class="rounded-2xl border border-fondo-login bg-white p-10 text-center text-texto/70">
            Cargando detalle de la compra...
        </div>

        <div v-else-if="error || !compra" class="rounded-2xl border border-fondo-login bg-white p-6">
            <UAlert
                color="error"
                variant="subtle"
                title="No se pudo cargar la compra"
                :description="getApiErrorMessage(error, 'No se encontró la compra solicitada.')"
            />
            <UButton
                class="mt-4 bg-boton font-bold text-texto-login-admin hover:bg-boton-hover"
                @click="refresh"
            >
                Reintentar
            </UButton>
        </div>

        <template v-else>
            <header class="flex flex-col gap-3 border-b-2 border-fondo-login pb-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p class="text-sm font-semibold uppercase tracking-wide text-subtexto-login-admin">Seguimiento de pedido</p>
                    <h1 class="mt-1 text-3xl font-extrabold text-texto-login-admin">Compra #{{ compra.cod_venta }}</h1>
                    <p class="mt-1 text-sm text-texto/70">Realizada el {{ formatearFecha(compra.fecha) }}</p>
                </div>
                <a
                    :href="`/api/ventas/${compra.cod_venta}/boleta`"
                    class="inline-flex items-center justify-center gap-2 rounded-lg bg-boton px-4 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover"
                >
                    <UIcon name="i-lucide-download" />
                    Descargar boleta
                </a>
            </header>

            <section class="rounded-xl border border-fondo-login bg-white p-5">
                <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h2 class="text-lg font-bold text-texto-login-admin">Estado del pedido</h2>
                    <div class="flex flex-wrap items-center gap-3">
                        <span class="w-fit rounded-full bg-boton/15 px-3 py-1 text-sm font-bold text-texto-login-admin">
                            {{ estadoCompra(compra.estado) }}
                        </span>
                        <UButton
                            :loading="cargando"
                            :disabled="cargando"
                            variant="outline"
                            class="border-boton text-texto-login-admin"
                            @click="refresh"
                        >
                            Actualizar estado
                        </UButton>
                    </div>
                </div>

                <div v-if="compra.estado === 5" class="mt-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                    Este pedido fue cancelado. El registro se conserva en tu historial.
                </div>
                <div v-else-if="compra.estado === 4" class="mt-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                    Este pedido figura como devuelto. Contacta a la tienda si necesitas más información.
                </div>
                <ol v-else class="mt-5 grid gap-4 sm:grid-cols-3">
                    <li
                        v-for="estado in estadosSeguimiento"
                        :key="estado.value"
                        class="flex items-center gap-3"
                    >
                        <span
                            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold"
                            :class="compra.estado >= estado.value
                                ? 'bg-boton text-texto-login-admin'
                                : 'bg-fondo-card text-texto/50'"
                        >
                            <UIcon
                                v-if="compra.estado > estado.value"
                                name="i-lucide-check"
                            />
                            <span v-else>{{ estado.value }}</span>
                        </span>
                        <span
                            class="text-sm"
                            :class="compra.estado >= estado.value ? 'font-bold text-texto-login-admin' : 'text-texto/60'"
                        >
                            {{ estado.label }}
                        </span>
                    </li>
                </ol>
            </section>

            <div class="grid gap-6 md:grid-cols-[minmax(0,1fr)_300px]">
                <section class="rounded-xl border border-fondo-login bg-white p-5">
                    <h2 class="text-lg font-bold text-texto-login-admin">Productos</h2>
                    <ul class="mt-3 divide-y divide-fondo-login">
                        <li
                            v-for="(detalle, indice) in compra.detalles"
                            :key="`${compra.cod_venta}-${indice}`"
                            class="flex justify-between gap-4 py-3"
                        >
                            <div>
                                <p class="font-semibold text-texto-login-admin">{{ detalle.producto.nom_producto }}</p>
                                <p class="text-sm text-texto/70">
                                    {{ detalle.cantidad }} × {{ formatearPrecio(detalle.precio_unitario) }}
                                </p>
                            </div>
                            <p class="shrink-0 font-semibold text-texto-login-admin">
                                {{ formatearPrecio(detalle.subtotal) }}
                            </p>
                        </li>
                    </ul>
                </section>

                <aside class="space-y-5">
                    <section class="rounded-xl border border-fondo-login bg-white p-5">
                        <h2 class="text-lg font-bold text-texto-login-admin">Entrega y pago</h2>
                        <dl class="mt-3 space-y-3 text-sm">
                            <div>
                                <dt class="font-semibold text-texto-login-admin">Tipo de entrega</dt>
                                <dd class="text-texto/75">{{ compra.tipo_entrega === 1 ? 'Despacho' : 'Retiro en tienda' }}</dd>
                            </div>
                            <div v-if="compra.envio">
                                <dt class="font-semibold text-texto-login-admin">Dirección</dt>
                                <dd class="text-texto/75">
                                    {{ compra.envio.direccion_venta }}, {{ compra.envio.comuna.nom_comuna }}
                                </dd>
                            </div>
                            <div>
                                <dt class="font-semibold text-texto-login-admin">Medio de pago</dt>
                                <dd class="text-texto/75">{{ metodoPagoTexto(compra.metodo_pago) }}</dd>
                            </div>
                        </dl>
                    </section>

                    <section class="rounded-xl border border-fondo-login bg-white p-5">
                        <h2 class="text-lg font-bold text-texto-login-admin">Resumen</h2>
                        <dl class="mt-3 space-y-3 text-sm text-texto-login-admin">
                            <div class="flex justify-between gap-3">
                                <dt>Productos (IVA incluido)</dt>
                                <dd>{{ formatearPrecio(subtotalProductos) }}</dd>
                            </div>
                            <div v-if="compra.cupon" class="flex justify-between gap-3 text-green-800">
                                <dt>Cupón {{ compra.cupon.codigo }} ({{ compra.cupon.porcentaje_descuento }}%)</dt>
                                <dd>−{{ formatearPrecio(descuento) }}</dd>
                            </div>
                            <div v-if="compra.envio" class="flex justify-between gap-3">
                                <dt>Despacho</dt>
                                <dd>{{ formatearPrecio(costoEnvio) }}</dd>
                            </div>
                            <div class="flex justify-between gap-3">
                                <dt>IVA incluido ({{ compra.iva }}%, informativo)</dt>
                                <dd>{{ formatearPrecio(montoIva) }}</dd>
                            </div>
                            <div class="flex justify-between gap-3 border-t border-fondo-login pt-3 font-extrabold">
                                <dt>Total</dt>
                                <dd>{{ formatearPrecio(compra.total) }}</dd>
                            </div>
                        </dl>
                    </section>
                </aside>
            </div>
        </template>
    </section>
</template>
