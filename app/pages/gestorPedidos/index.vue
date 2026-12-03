<script setup lang="ts">
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

definePageMeta({
    middleware: ['empleado']
})

type Pedido = {
    cod_venta: number
    fecha: string
    total: number
    estado: number
    tipo_entrega: number
    cliente: {
        id_cliente: number
        nombres: string
        ap_paterno: string
        ap_materno: string
        correo: string
    }
    envio: {
        direccion_venta: string
        costo_envio: number
        comuna: { nom_comuna: string }
    } | null
    _count: { detalles: number }
}

type PedidosPaginados = {
    pedidos: Pedido[]
    total: number
    pagina: number
    porPagina: number
    totalPaginas: number
}

const paginaActual = ref(1)
const busqueda = ref('')
const estadoSeleccionado = ref<number | null>(null)
const pedidoParaCancelar = ref<Pedido | null>(null)
const mostrandoConfirmacionCancelar = ref(false)
const cancelandoPedido = ref(false)
const errorCancelacion = ref('')
const fechaDesde = ref('')
const fechaHasta = ref('')
const errorInforme = ref('')
const generandoInforme = ref(false)
const { user } = useUserSession()
const toast = useToast()
const esAdministrador = computed(() =>
    user.value?.tipo_usuario === 'empleado' && user.value.tipo_cuenta === 1
)
const parametrosPedidos = computed(() => ({
    pagina: paginaActual.value,
    busqueda: busqueda.value.trim() || undefined,
    estado: estadoSeleccionado.value ?? undefined,
    fechaDesde: fechaDesde.value || undefined,
    fechaHasta: fechaHasta.value || undefined
}))

const {
    data: resultado,
    pending: cargando,
    error,
    refresh
} = await useFetch<PedidosPaginados>('/api/pedidos', { query: parametrosPedidos })

const pedidos = computed(() => resultado.value?.pedidos ?? [])
const totalPedidos = computed(() => resultado.value?.total ?? 0)
const totalPaginas = computed(() => resultado.value?.totalPaginas ?? 0)
const porPagina = computed(() => resultado.value?.porPagina ?? 20)

watch([busqueda, estadoSeleccionado, fechaDesde, fechaHasta], () => {
    paginaActual.value = 1
})
watch(() => resultado.value?.pagina, (pagina) => {
    if (pagina && pagina !== paginaActual.value) paginaActual.value = pagina
})

const estados = [
    { value: 1, label: 'Preparando' },
    { value: 2, label: 'En reparto' },
    { value: 3, label: 'Entregado' },
    { value: 4, label: 'Devuelto' },
    { value: 5, label: 'Cancelado' }
]

function estadoTexto(estado: number): string {
    return estados.find(item => item.value === estado)?.label ?? 'Desconocido'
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

function limpiarFiltros() {
    busqueda.value = ''
    estadoSeleccionado.value = null
    fechaDesde.value = ''
    fechaHasta.value = ''
    paginaActual.value = 1
}

function abrirConfirmacionCancelacion(pedido: Pedido) {
    pedidoParaCancelar.value = pedido
    errorCancelacion.value = ''
    mostrandoConfirmacionCancelar.value = true
}

async function cancelarPedido() {
    if (!pedidoParaCancelar.value) return
    cancelandoPedido.value = true
    errorCancelacion.value = ''

    try {
        await $fetch(`/api/pedidos/${pedidoParaCancelar.value.cod_venta}/estado`, {
            method: 'PATCH',
            body: { estado: 5 }
        })
        mostrandoConfirmacionCancelar.value = false
        toast.add({ color: 'success', title: 'Pedido cancelado; se conservó el registro y se devolvió el stock.' })
        await refresh()
    } catch (error: unknown) {
        errorCancelacion.value = getApiErrorMessage(error, 'No se pudo cancelar el pedido.')
    } finally {
        cancelandoPedido.value = false
    }
}

async function generarInforme() {
    errorInforme.value = ''
    if (fechaDesde.value && fechaHasta.value && fechaDesde.value > fechaHasta.value) {
        errorInforme.value = 'La fecha de inicio no puede ser posterior a la fecha de término.'
        return
    }

    generandoInforme.value = true
    try {
        const archivo = await $fetch<Blob>('/api/informes/pedidos/pdf', {
            query: {
                busqueda: busqueda.value.trim() || undefined,
                estado: estadoSeleccionado.value ?? undefined,
                fechaDesde: fechaDesde.value || undefined,
                fechaHasta: fechaHasta.value || undefined
            },
            responseType: 'blob'
        })
        const url = URL.createObjectURL(archivo)
        const enlace = document.createElement('a')
        enlace.href = url
        enlace.download = 'informe-pedidos.pdf'
        document.body.appendChild(enlace)
        enlace.click()
        enlace.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error: unknown) {
        errorInforme.value = getApiErrorMessage(error, 'No se pudo generar el informe. Intenta nuevamente.')
    } finally {
        generandoInforme.value = false
    }
}
</script>

<template>
    <section class="space-y-6">
        <header class="border-b-2 border-fondo-login pb-4">
            <h1 class="text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">PEDIDOS</h1>
            <p class="mt-2 text-texto/70">Consulta pedidos, filtra resultados y actualiza sus datos de gestión.</p>
        </header>

        <div class="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <UInput
                v-model="busqueda"
                icon="i-lucide-search"
                placeholder="N.º de pedido, cliente o correo"
                :ui="{ base: 'bg-fondo-general/90 text-texto-formulario focus-visible:ring-boton' }"
            />
            <select
                v-model="estadoSeleccionado"
                class="w-full rounded-md bg-fondo-general/90 px-3 py-2 text-texto-formulario ring-1 ring-fondo-login focus:outline-none focus:ring-2 focus:ring-boton"
            >
                <option :value="null">Todos los estados</option>
                <option v-for="estado in estados" :key="estado.value" :value="estado.value">
                    {{ estado.label }}
                </option>
            </select>
            <label class="flex items-center gap-2 text-sm text-texto/75">
                Desde
                <input v-model="fechaDesde" type="date" class="min-w-0 flex-1 rounded-md bg-fondo-general/90 px-2 py-2 ring-1 ring-fondo-login">
            </label>
            <label class="flex items-center gap-2 text-sm text-texto/75">
                Hasta
                <input v-model="fechaHasta" type="date" class="min-w-0 flex-1 rounded-md bg-fondo-general/90 px-2 py-2 ring-1 ring-fondo-login">
            </label>
        </div>

        <div v-if="esAdministrador" class="flex justify-end">
            <UButton
                :disabled="generandoInforme"
                class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover disabled:opacity-50"
                @click="generarInforme"
            >
                {{ generandoInforme ? 'Generando informe...' : 'Generar informe PDF' }}
            </UButton>
        </div>
        <UAlert
            v-if="errorInforme"
            color="error"
            variant="subtle"
            title="No se pudo generar el informe"
            :description="errorInforme"
        />

        <UAlert
            v-if="error"
            color="error"
            variant="subtle"
            title="No se pudieron cargar los pedidos"
            :description="getApiErrorMessage(error, 'Revisa la conexión e intenta nuevamente.')"
        />
        <div v-else-if="cargando" class="rounded-2xl border border-fondo-login bg-white p-10 text-center text-texto/70">
            Cargando pedidos...
        </div>
        <div v-else-if="pedidos.length === 0" class="rounded-2xl border border-fondo-login bg-white p-10 text-center">
            <p class="font-semibold text-texto-login-admin">No hay pedidos que coincidan con los filtros.</p>
            <UButton class="mt-4 bg-boton font-bold text-texto-login-admin hover:bg-boton-hover" @click="limpiarFiltros">
                Limpiar filtros
            </UButton>
        </div>

        <div v-else class="space-y-3">
            <article
                v-for="pedido in pedidos"
                :key="pedido.cod_venta"
                class="flex flex-col gap-4 rounded-xl border border-fondo-login bg-white p-5 lg:flex-row lg:items-center lg:justify-between"
            >
                <div class="min-w-0 space-y-1">
                    <h2 class="font-bold text-texto-login-admin">Pedido #{{ pedido.cod_venta }}</h2>
                    <p class="text-sm text-texto/70">
                        {{ pedido.cliente.nombres }} {{ pedido.cliente.ap_paterno }} {{ pedido.cliente.ap_materno }}
                        · {{ pedido.cliente.correo }}
                    </p>
                    <p class="text-sm text-texto/70">
                        {{ formatearFecha(pedido.fecha) }} · {{ pedido._count.detalles }} productos
                        · {{ pedido.tipo_entrega === 1 ? 'Despacho' : 'Retiro en tienda' }}
                    </p>
                    <p v-if="pedido.envio" class="truncate text-sm text-texto/70">
                        {{ pedido.envio.direccion_venta }}, {{ pedido.envio.comuna.nom_comuna }}
                    </p>
                </div>
                <div class="flex shrink-0 flex-wrap items-center gap-3">
                    <span
                        class="rounded-full px-3 py-1 text-sm font-bold"
                        :class="pedido.estado === 5 ? 'bg-boton-eliminar text-white' : 'bg-boton/15 text-texto-login-admin'"
                    >
                        {{ estadoTexto(pedido.estado) }}
                    </span>
                    <span class="font-extrabold text-texto-login-admin">{{ formatearPrecio(pedido.total) }}</span>
                    <NuxtLink
                        :to="`/gestorPedidos/${pedido.cod_venta}`"
                        class="inline-flex items-center gap-2 rounded-lg bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover"
                    >
                        Ver pedido
                    </NuxtLink>
                    <UButton
                        v-if="pedido.estado === 1 || pedido.estado === 2"
                        class="bg-boton-eliminar font-bold text-white hover:bg-boton-eliminar-hover"
                        @click="abrirConfirmacionCancelacion(pedido)"
                    >
                        Cancelar pedido
                    </UButton>
                </div>
            </article>
        </div>

        <div v-if="totalPedidos > 0" class="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p class="text-sm text-texto/70">
                Mostrando {{ (paginaActual - 1) * porPagina + 1 }}–{{ Math.min(paginaActual * porPagina, totalPedidos) }}
                de {{ totalPedidos }} pedidos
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

        <Popups
            v-model:open="mostrandoConfirmacionCancelar"
            title="Cancelar pedido"
            :description="pedidoParaCancelar
                ? `¿Confirmas la cancelación del pedido #${pedidoParaCancelar.cod_venta}? El registro se conservará en la base de datos y los productos volverán al inventario.`
                : ''"
        >
            <UAlert
                v-if="errorCancelacion"
                color="error"
                variant="subtle"
                title="No se pudo cancelar"
                :description="errorCancelacion"
                class="mb-4"
            />
            <div class="flex items-center justify-between gap-3">
                <UButton
                    type="button"
                    variant="outline"
                    class="w-full justify-center border-boton text-texto-login-admin"
                    :disabled="cancelandoPedido"
                    @click="mostrandoConfirmacionCancelar = false"
                >
                    Volver
                </UButton>
                <UButton
                    type="button"
                    :loading="cancelandoPedido"
                    :disabled="cancelandoPedido"
                    class="w-full justify-center bg-boton-eliminar font-bold text-white hover:bg-boton-eliminar-hover"
                    @click="cancelarPedido"
                >
                    Confirmar cancelación
                </UButton>
            </div>
        </Popups>
    </section>
</template>
