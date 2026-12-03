<script setup lang="ts">
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

definePageMeta({
    middleware: ['cliente']
})

type Compra = {
    cod_venta: number
    fecha: string
    total: number
    estado: number
    metodo_pago: number
    tipo_entrega: number
}

type ComprasPaginadas = {
    compras: Compra[]
    total: number
    pagina: number
    porPagina: number
    totalPaginas: number
}

const paginaActual = ref(1)
const parametrosCompras = computed(() => ({ pagina: paginaActual.value }))
const {
    data: resultadoCompras,
    pending: cargando,
    error,
    refresh
} = await useFetch<ComprasPaginadas>('/api/ventas/mis-compras', {
    query: parametrosCompras
})
const compras = computed(() => resultadoCompras.value?.compras ?? [])
const totalCompras = computed(() => resultadoCompras.value?.total ?? 0)
const comprasPorPagina = computed(() => resultadoCompras.value?.porPagina ?? 10)
const totalPaginas = computed(() => resultadoCompras.value?.totalPaginas ?? 0)

watch(() => resultadoCompras.value?.pagina, (pagina) => {
    if (pagina && pagina !== paginaActual.value) {
        paginaActual.value = pagina
    }
})

function formatearPrecio(valor: number): string {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        maximumFractionDigits: 0
    }).format(valor)
}

function formatearFecha(fecha: string): string {
    const [anio, mes, dia] = fecha.slice(0, 10).split('-')
    return `${dia}-${mes}-${anio}`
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
        <header class="border-b-2 border-fondo-login pb-4">
            <h1 class="text-2xl font-extrabold tracking-tight text-texto-login-admin">Mis compras</h1>
            <p class="mt-1 text-sm text-texto/70">Consulta tus pedidos y descarga nuevamente sus boletas.</p>
        </header>

        <div v-if="cargando" class="rounded-2xl border border-fondo-login bg-white p-10 text-center text-texto/70">
            Cargando tus compras...
        </div>

        <div v-else-if="error" class="rounded-2xl border border-fondo-login bg-white p-6">
            <UAlert
                color="error"
                variant="subtle"
                title="No se pudieron cargar tus compras"
                :description="getApiErrorMessage(error, 'Intenta recargar la página.')"
            />
            <UButton
                class="mt-4 bg-boton font-bold text-texto-login-admin hover:bg-boton-hover"
                @click="refresh"
            >
                Reintentar
            </UButton>
        </div>

        <div v-else-if="!compras?.length" class="rounded-2xl border border-fondo-login bg-white p-10 text-center">
            <UIcon name="i-lucide-shopping-bag" class="mx-auto h-10 w-10 text-texto/50" />
            <h2 class="mt-4 text-lg font-bold text-texto-login-admin">Todavía no tienes compras</h2>
            <NuxtLink to="/productos" class="mt-4 inline-flex font-semibold text-texto-login-admin underline">
                Explorar productos
            </NuxtLink>
        </div>

        <div v-else class="space-y-4">
            <article
                v-for="compra in compras"
                :key="compra.cod_venta"
                class="flex flex-col gap-4 rounded-xl border border-fondo-login bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
            >
                <div>
                    <h2 class="font-bold text-texto-login-admin">Compra #{{ compra.cod_venta }}</h2>
                    <p class="mt-1 text-sm text-texto/70">
                        {{ formatearFecha(compra.fecha) }} · {{ compra.tipo_entrega === 1 ? 'Despacho' : 'Retiro en tienda' }}
                    </p>
                    <p class="text-sm text-texto/70">
                        {{ estadoCompra(compra.estado) }} · {{ metodoPagoTexto(compra.metodo_pago) }}
                    </p>
                    <p class="mt-2 font-bold text-texto-login-admin">{{ formatearPrecio(compra.total) }}</p>
                </div>
                <a
                    :href="`/api/ventas/${compra.cod_venta}/boleta`"
                    class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-boton px-4 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover"
                >
                    <UIcon name="i-lucide-download" />
                    Descargar boleta
                </a>
            </article>

            <div class="flex flex-col items-center justify-between gap-3 sm:flex-row">
                <p class="text-sm text-texto/70">
                    Mostrando {{ (paginaActual - 1) * comprasPorPagina + 1 }}–{{ Math.min(paginaActual * comprasPorPagina, totalCompras) }}
                    de {{ totalCompras }} compras
                </p>
                <div class="flex items-center gap-3">
                    <UButton
                        :disabled="paginaActual <= 1 || cargando"
                        class="bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover disabled:opacity-50"
                        @click="paginaActual--"
                    >
                        Anterior
                    </UButton>
                    <span class="text-sm text-texto">Página {{ paginaActual }} de {{ totalPaginas }}</span>
                    <UButton
                        :disabled="paginaActual >= totalPaginas || cargando"
                        class="bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover disabled:opacity-50"
                        @click="paginaActual++"
                    >
                        Siguiente
                    </UButton>
                </div>
            </div>
        </div>
    </section>
</template>
