<script setup lang="ts">
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

definePageMeta({
    middleware: ['admin']
})

type InformeStock = {
    productos: {
        cod_producto: number
        nom_producto: string
        stock: number
        stock_critico: number
        activo: boolean
        marca: string
        categorias: string
        estadoStock: string
    }[]
    resumen: {
        totalProductos: number
        sinStock: number
        bajoStock: number
        disponibles: number
        inactivos: number
    }
    total: number
    pagina: number
    porPagina: number
    totalPaginas: number
}

const paginaActual = ref(1)
const parametros = computed(() => ({ pagina: paginaActual.value }))
const {
    data: informe,
    pending: cargando,
    error
} = await useFetch<InformeStock>('/api/informes/stock', { query: parametros })

watch(() => informe.value?.pagina, (pagina) => {
    if (pagina && pagina !== paginaActual.value) {
        paginaActual.value = pagina
    }
})

function descargarPdf() {
    const enlace = document.createElement('a')
    enlace.href = '/api/informes/stock/pdf'
    enlace.download = 'informe-stock.pdf'
    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()
}
</script>

<template>
    <section class="space-y-6">
        <header class="flex flex-wrap items-end justify-between gap-3 border-b-2 border-fondo-login pb-4">
            <div>
                <h1 class="text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">INFORME DE STOCK</h1>
                <p class="mt-2 text-texto/70">Productos con stock normal, bajo el nivel crítico y agotados.</p>
            </div>
            <UButton class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover" @click="descargarPdf">
                Descargar PDF
            </UButton>
        </header>

        <UAlert
            v-if="error"
            color="error"
            variant="subtle"
            title="No se pudo generar el informe"
            :description="getApiErrorMessage(error, 'Intenta recargar la página.')"
        />
        <div v-else-if="cargando" class="rounded-xl border border-fondo-login bg-white p-8 text-center text-texto/70">
            Cargando informe...
        </div>
        <template v-else-if="informe">
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <article class="rounded-xl border border-fondo-login bg-white p-5">
                    <p class="text-sm text-texto/70">Productos</p>
                    <p class="mt-1 text-2xl font-extrabold text-texto-login-admin">{{ informe.resumen.totalProductos }}</p>
                </article>
                <article class="rounded-xl border border-fondo-login bg-white p-5">
                    <p class="text-sm text-texto/70">Sin stock</p>
                    <p class="mt-1 text-2xl font-extrabold text-red-700">{{ informe.resumen.sinStock }}</p>
                </article>
                <article class="rounded-xl border border-fondo-login bg-white p-5">
                    <p class="text-sm text-texto/70">Bajo stock crítico</p>
                    <p class="mt-1 text-2xl font-extrabold text-amber-700">{{ informe.resumen.bajoStock }}</p>
                </article>
                <article class="rounded-xl border border-fondo-login bg-white p-5">
                    <p class="text-sm text-texto/70">Disponibles</p>
                    <p class="mt-1 text-2xl font-extrabold text-green-700">{{ informe.resumen.disponibles }}</p>
                </article>
                <article class="rounded-xl border border-fondo-login bg-white p-5">
                    <p class="text-sm text-texto/70">Inactivos</p>
                    <p class="mt-1 text-2xl font-extrabold text-texto-login-admin">{{ informe.resumen.inactivos }}</p>
                </article>
            </div>

            <div class="overflow-x-auto rounded-xl border border-fondo-login bg-white">
                <table class="w-full min-w-[900px] text-left text-sm">
                    <thead class="bg-fondo-general/80 text-texto-login-admin">
                        <tr>
                            <th class="px-4 py-3">Código</th>
                            <th class="px-4 py-3">Producto</th>
                            <th class="px-4 py-3">Marca</th>
                            <th class="px-4 py-3">Categorías</th>
                            <th class="px-4 py-3 text-center">Stock</th>
                            <th class="px-4 py-3 text-center">Crítico</th>
                            <th class="px-4 py-3">Disponibilidad</th>
                            <th class="px-4 py-3">Catálogo</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-fondo-login text-black">
                        <tr v-for="producto in informe.productos" :key="producto.cod_producto">
                            <td class="px-4 py-3">{{ producto.cod_producto }}</td>
                            <td class="px-4 py-3 font-semibold">{{ producto.nom_producto }}</td>
                            <td class="px-4 py-3">{{ producto.marca }}</td>
                            <td class="px-4 py-3">{{ producto.categorias }}</td>
                            <td class="px-4 py-3 text-center">{{ producto.stock }}</td>
                            <td class="px-4 py-3 text-center">{{ producto.stock_critico }}</td>
                            <td class="px-4 py-3">{{ producto.estadoStock }}</td>
                            <td class="px-4 py-3">{{ producto.activo ? 'Activo' : 'Inactivo' }}</td>
                        </tr>
                        <tr v-if="informe.productos.length === 0">
                            <td colspan="8" class="px-4 py-8 text-center text-black">
                                No hay productos registrados.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div v-if="informe.total > 0" class="flex flex-col items-center justify-between gap-3 sm:flex-row">
                <p class="text-sm text-texto/70">
                    Mostrando {{ (paginaActual - 1) * informe.porPagina + 1 }}–{{ Math.min(paginaActual * informe.porPagina, informe.total) }}
                    de {{ informe.total }} productos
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
