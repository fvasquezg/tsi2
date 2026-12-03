<script setup lang="ts">
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

definePageMeta({
    middleware: ['empleado']
})

type Cliente = {
    id_cliente: number
    correo: string
    nombres: string
    ap_paterno: string
    ap_materno: string
    direccion: string
    fono: string
    activa: boolean
    comuna: { nom_comuna: string }
    _count: { ventas: number }
}

type ClientesPaginados = {
    clientes: Cliente[]
    total: number
    pagina: number
    porPagina: number
    totalPaginas: number
}

const paginaActual = ref(1)
const busqueda = ref('')
const parametrosClientes = computed(() => ({
    pagina: paginaActual.value,
    busqueda: busqueda.value.trim() || undefined
}))
const {
    data: resultado,
    pending: cargando,
    error
} = await useFetch<ClientesPaginados>('/api/clientes/paginado', { query: parametrosClientes })

const clientes = computed(() => resultado.value?.clientes ?? [])
const totalClientes = computed(() => resultado.value?.total ?? 0)
const porPagina = computed(() => resultado.value?.porPagina ?? 20)
const totalPaginas = computed(() => resultado.value?.totalPaginas ?? 0)

watch(busqueda, () => {
    paginaActual.value = 1
})
watch(() => resultado.value?.pagina, (pagina) => {
    if (pagina && pagina !== paginaActual.value) paginaActual.value = pagina
})
</script>

<template>
    <section class="space-y-6">
        <header class="border-b-2 border-fondo-login pb-4">
            <h1 class="text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">CLIENTES</h1>
            <p class="mt-2 text-texto/70">Consulta los datos de contacto y el historial de compras de cada cliente.</p>
        </header>

        <UInput
            v-model="busqueda"
            icon="i-lucide-search"
            placeholder="Buscar por nombre, correo o teléfono"
            :ui="{ base: 'bg-fondo-general/90 text-texto-formulario focus-visible:ring-boton' }"
        />

        <UAlert
            v-if="error"
            color="error"
            variant="subtle"
            title="No se pudieron cargar los clientes"
            :description="getApiErrorMessage(error, 'Revisa la conexión e intenta nuevamente.')"
        />
        <div v-else-if="cargando" class="rounded-2xl border border-fondo-login bg-white p-10 text-center text-texto/70">
            Cargando clientes...
        </div>
        <div v-else-if="clientes.length === 0" class="rounded-2xl border border-fondo-login bg-white p-10 text-center text-texto/70">
            No hay clientes que coincidan con la búsqueda.
        </div>

        <div v-else class="space-y-3">
            <article
                v-for="cliente in clientes"
                :key="cliente.id_cliente"
                class="flex flex-col gap-4 rounded-xl border border-fondo-login bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
            >
                <div class="min-w-0">
                    <h2 class="font-bold text-texto-login-admin">
                        {{ cliente.nombres }} {{ cliente.ap_paterno }} {{ cliente.ap_materno }}
                    </h2>
                    <p class="text-sm text-texto/70">{{ cliente.correo }} · {{ cliente.fono }}</p>
                    <p class="text-sm text-texto/70">{{ cliente.direccion }}, {{ cliente.comuna.nom_comuna }}</p>
                    <p class="mt-1 text-sm text-texto/70">
                        {{ cliente._count.ventas }} {{ cliente._count.ventas === 1 ? 'compra' : 'compras' }}
                        · {{ cliente.activa ? 'Cuenta activa' : 'Cuenta desactivada' }}
                    </p>
                </div>
                <NuxtLink
                    :to="`/gestorClientes/${cliente.id_cliente}`"
                    class="inline-flex shrink-0 items-center justify-center rounded-lg bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover"
                >
                    Ver historial
                </NuxtLink>
            </article>
        </div>

        <div v-if="totalClientes > 0" class="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p class="text-sm text-texto/70">
                Mostrando {{ (paginaActual - 1) * porPagina + 1 }}–{{ Math.min(paginaActual * porPagina, totalClientes) }}
                de {{ totalClientes }} clientes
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
    </section>
</template>
