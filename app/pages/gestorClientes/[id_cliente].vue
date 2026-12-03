<script setup lang="ts">
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

definePageMeta({
    middleware: ['empleado']
})

type Compra = {
    cod_venta: number
    fecha: string
    total: number
    estado: number
    metodo_pago: number
    tipo_entrega: number
}

type HistorialCliente = {
    cliente: {
        id_cliente: number
        correo: string
        nombres: string
        ap_paterno: string
        ap_materno: string
        direccion: string
        fono: string
        activa: boolean
        comuna: { nom_comuna: string }
    }
    compras: Compra[]
    total: number
    pagina: number
    porPagina: number
    totalPaginas: number
}

const route = useRoute()
const paginaActual = ref(1)
const parametros = computed(() => ({ pagina: paginaActual.value }))
const {
    data: resultado,
    pending: cargando,
    error
} = await useFetch<HistorialCliente>(
    () => `/api/clientes/${route.params.id_cliente}`,
    { query: parametros }
)

watch(() => resultado.value?.pagina, (pagina) => {
    if (pagina && pagina !== paginaActual.value) paginaActual.value = pagina
})

const estados: Record<number, string> = {
    1: 'Preparando',
    2: 'En reparto',
    3: 'Entregado',
    4: 'Devuelto',
    5: 'Cancelado'
}
const metodosPago: Record<number, string> = {
    1: 'Débito',
    2: 'Crédito',
    3: 'Transferencia',
    4: 'Efectivo'
}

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
</script>

<template>
    <section class="space-y-6">
        <NuxtLink to="/gestorClientes" class="inline-flex items-center gap-2 font-semibold text-texto-login-admin hover:underline">
            <UIcon name="i-lucide-arrow-left" />
            Volver a clientes
        </NuxtLink>

        <UAlert
            v-if="error"
            color="error"
            variant="subtle"
            title="No se pudo cargar el cliente"
            :description="getApiErrorMessage(error, 'Comprueba que el cliente exista e inténtalo nuevamente.')"
        />
        <div v-else-if="cargando || !resultado" class="rounded-2xl border border-fondo-login bg-white p-10 text-center text-texto/70">
            Cargando cliente...
        </div>

        <template v-else>
            <header class="border-b-2 border-fondo-login pb-4">
                <h1 class="text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">
                    {{ resultado.cliente.nombres }} {{ resultado.cliente.ap_paterno }} {{ resultado.cliente.ap_materno }}
                </h1>
                <p class="mt-2 text-texto/70">
                    Cliente #{{ resultado.cliente.id_cliente }} ·
                    {{ resultado.cliente.activa ? 'Cuenta activa' : 'Cuenta desactivada' }}
                </p>
            </header>

            <section class="grid gap-4 rounded-xl border border-fondo-login bg-white p-5 sm:grid-cols-2">
                <div>
                    <h2 class="font-bold text-texto-login-admin">Contacto</h2>
                    <p class="mt-2 text-sm text-texto/75">{{ resultado.cliente.correo }}</p>
                    <p class="text-sm text-texto/75">{{ resultado.cliente.fono }}</p>
                </div>
                <div>
                    <h2 class="font-bold text-texto-login-admin">Dirección de perfil</h2>
                    <p class="mt-2 text-sm text-texto/75">
                        {{ resultado.cliente.direccion }}, {{ resultado.cliente.comuna.nom_comuna }}
                    </p>
                </div>
            </section>

            <section class="space-y-4">
                <div class="flex flex-wrap items-end justify-between gap-2">
                    <h2 class="text-2xl font-bold text-texto-login-admin">Historial de compras</h2>
                    <span class="text-sm text-texto/70">{{ resultado.total }} compras</span>
                </div>

                <div v-if="resultado.compras.length === 0" class="rounded-xl border border-fondo-login bg-white p-8 text-center text-texto/70">
                    Este cliente aún no tiene compras.
                </div>
                <div v-else class="space-y-3">
                    <article
                        v-for="compra in resultado.compras"
                        :key="compra.cod_venta"
                        class="flex flex-col gap-3 rounded-xl border border-fondo-login bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                        <div>
                            <h3 class="font-bold text-texto-login-admin">Pedido #{{ compra.cod_venta }}</h3>
                            <p class="text-sm text-texto/70">{{ formatearFecha(compra.fecha) }} · {{ estados[compra.estado] ?? 'Desconocido' }}</p>
                            <p class="text-sm text-texto/70">
                                {{ compra.tipo_entrega === 1 ? 'Despacho' : 'Retiro en tienda' }}
                                · {{ metodosPago[compra.metodo_pago] ?? 'No especificado' }}
                            </p>
                        </div>
                        <div class="flex items-center justify-between gap-3 sm:justify-end">
                            <span class="font-extrabold text-texto-login-admin">{{ formatearPrecio(compra.total) }}</span>
                            <NuxtLink
                                :to="`/gestorPedidos/${compra.cod_venta}`"
                                class="rounded-lg bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover"
                            >
                                Ver pedido
                            </NuxtLink>
                        </div>
                    </article>
                </div>

                <div v-if="resultado.total > 0" class="flex items-center justify-between gap-3">
                    <p class="text-sm text-texto/70">
                        Página {{ paginaActual }} de {{ resultado.totalPaginas }}
                    </p>
                    <div class="flex gap-2">
                        <UButton
                            :disabled="paginaActual <= 1 || cargando"
                            class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover disabled:opacity-50"
                            @click="paginaActual--"
                        >
                            Anterior
                        </UButton>
                        <UButton
                            :disabled="paginaActual >= resultado.totalPaginas || cargando"
                            class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover disabled:opacity-50"
                            @click="paginaActual++"
                        >
                            Siguiente
                        </UButton>
                    </div>
                </div>
            </section>
        </template>
    </section>
</template>
