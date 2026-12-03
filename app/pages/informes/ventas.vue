<script setup lang="ts">
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

definePageMeta({
    middleware: ['admin']
})

type InformeVentas = {
    ventas: {
        cod_venta: number
        fecha: string
        total: number
        estado: number
        metodo_pago: number
        nombreCliente: string
        estadoTexto: string
        metodoPagoTexto: string
    }[]
    resumen: {
        cantidadPedidos: number
        pedidosDevueltos: number
        montoTotal: number
        montoNoDevuelto: number
    }
    total: number
    pagina: number
    porPagina: number
    totalPaginas: number
}

function fechaHoyChile(): string {
    const partes = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Santiago',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date())
    const obtener = (tipo: string) => partes.find(parte => parte.type === tipo)?.value ?? ''
    return `${obtener('year')}-${obtener('month')}-${obtener('day')}`
}

const hastaInicial = fechaHoyChile()
const fechaDesde = ref(`${hastaInicial.slice(0, 7)}-01`)
const fechaHasta = ref(hastaInicial)
const paginaActual = ref(1)
const parametros = computed(() => ({
    pagina: paginaActual.value,
    fechaDesde: fechaDesde.value || undefined,
    fechaHasta: fechaHasta.value || undefined
}))
const {
    data: informe,
    pending: cargando,
    error
} = await useFetch<InformeVentas>('/api/informes/ventas', { query: parametros })
const errorPdf = ref('')

watch([fechaDesde, fechaHasta], () => {
    paginaActual.value = 1
})

watch(() => informe.value?.pagina, (pagina) => {
    if (pagina && pagina !== paginaActual.value) {
        paginaActual.value = pagina
    }
})

function formatoPrecio(valor: number): string {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        maximumFractionDigits: 0
    }).format(valor)
}

function descargarPdf() {
    errorPdf.value = ''
    if (!fechaDesde.value || !fechaHasta.value) {
        errorPdf.value = 'Selecciona ambas fechas para generar el informe.'
        return
    }
    if (fechaDesde.value > fechaHasta.value) {
        errorPdf.value = 'La fecha de inicio no puede ser posterior a la fecha de término.'
        return
    }

    const query = new URLSearchParams({
        fechaDesde: fechaDesde.value,
        fechaHasta: fechaHasta.value
    })
    const enlace = document.createElement('a')
    enlace.href = `/api/informes/ventas/pdf?${query.toString()}`
    enlace.download = 'informe-ventas.pdf'
    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()
}
</script>

<template>
    <section class="space-y-6">
        <header class="border-b-2 border-fondo-login pb-4">
            <h1 class="text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">INFORME DE VENTAS</h1>
            <p class="mt-2 text-texto/70">Consulta los pedidos y montos registrados durante un período.</p>
        </header>

        <form class="flex flex-col gap-3 rounded-xl border border-fondo-login bg-white p-5 sm:flex-row sm:items-end" @submit.prevent>
            <label class="flex-1 space-y-1 text-sm font-semibold text-texto">
                Fecha desde
                <input v-model="fechaDesde" type="date" class="w-full rounded-md bg-fondo-general/90 px-3 py-2 ring-1 ring-fondo-login">
            </label>
            <label class="flex-1 space-y-1 text-sm font-semibold text-texto">
                Fecha hasta
                <input v-model="fechaHasta" type="date" class="w-full rounded-md bg-fondo-general/90 px-3 py-2 ring-1 ring-fondo-login">
            </label>
            <UButton class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover" @click="descargarPdf">
                Descargar PDF
            </UButton>
        </form>

        <UAlert v-if="errorPdf" color="error" variant="subtle" :description="errorPdf" />
        <UAlert
            v-if="error"
            color="error"
            variant="subtle"
            title="No se pudo generar el informe"
            :description="getApiErrorMessage(error, 'Revisa las fechas e intenta nuevamente.')"
        />
        <div v-else-if="cargando" class="rounded-xl border border-fondo-login bg-white p-8 text-center text-texto/70">
            Cargando informe...
        </div>
        <template v-else-if="informe">
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <article class="rounded-xl border border-fondo-login bg-white p-5">
                    <p class="text-sm text-texto/70">Pedidos del período</p>
                    <p class="mt-1 text-2xl font-extrabold text-texto-login-admin">{{ informe.resumen.cantidadPedidos }}</p>
                </article>
                <article class="rounded-xl border border-fondo-login bg-white p-5">
                    <p class="text-sm text-texto/70">Monto total de pedidos</p>
                    <p class="mt-1 text-2xl font-extrabold text-texto-login-admin">{{ formatoPrecio(informe.resumen.montoTotal) }}</p>
                </article>
                <article class="rounded-xl border border-fondo-login bg-white p-5">
                    <p class="text-sm text-texto/70">Monto no devuelto</p>
                    <p class="mt-1 text-2xl font-extrabold text-texto-login-admin">{{ formatoPrecio(informe.resumen.montoNoDevuelto) }}</p>
                </article>
                <article class="rounded-xl border border-fondo-login bg-white p-5">
                    <p class="text-sm text-texto/70">Pedidos devueltos</p>
                    <p class="mt-1 text-2xl font-extrabold text-texto-login-admin">{{ informe.resumen.pedidosDevueltos }}</p>
                </article>
            </div>

            <div class="overflow-x-auto rounded-xl border border-fondo-login bg-white">
                <table class="w-full min-w-[760px] text-left text-sm">
                    <thead class="bg-fondo-general/80 text-texto-login-admin">
                        <tr>
                            <th class="px-4 py-3">Pedido</th>
                            <th class="px-4 py-3">Fecha</th>
                            <th class="px-4 py-3">Cliente</th>
                            <th class="px-4 py-3">Estado</th>
                            <th class="px-4 py-3">Pago</th>
                            <th class="px-4 py-3 text-right">Total</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-fondo-login text-black">
                        <tr v-for="venta in informe.ventas" :key="venta.cod_venta">
                            <td class="px-4 py-3 font-semibold">#{{ venta.cod_venta }}</td>
                            <td class="px-4 py-3">{{ venta.fecha }}</td>
                            <td class="px-4 py-3">{{ venta.nombreCliente }}</td>
                            <td class="px-4 py-3">{{ venta.estadoTexto }}</td>
                            <td class="px-4 py-3">{{ venta.metodoPagoTexto }}</td>
                            <td class="px-4 py-3 text-right">{{ formatoPrecio(venta.total) }}</td>
                        </tr>
                        <tr v-if="informe.ventas.length === 0">
                            <td colspan="6" class="px-4 py-8 text-center text-black">
                                No hay ventas en el período seleccionado.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div v-if="informe.total > 0" class="flex flex-col items-center justify-between gap-3 sm:flex-row">
                <p class="text-sm text-texto/70">
                    Mostrando {{ (paginaActual - 1) * informe.porPagina + 1 }}–{{ Math.min(paginaActual * informe.porPagina, informe.total) }}
                    de {{ informe.total }} ventas
                </p>
                <div class="flex items-center gap-3">
                    <UButton
                        :disabled="paginaActual <= 1 || cargando"
                        class="bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover disabled:opacity-50"
                        @click="paginaActual--"
                    >
                        Anterior
                    </UButton>
                    <span class="text-sm text-texto">Página {{ paginaActual }} de {{ informe.totalPaginas }}</span>
                    <UButton
                        :disabled="paginaActual >= informe.totalPaginas || cargando"
                        class="bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover disabled:opacity-50"
                        @click="paginaActual++"
                    >
                        Siguiente
                    </UButton>
                </div>
            </div>
        </template>
    </section>
</template>
