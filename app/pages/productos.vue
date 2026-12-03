<script setup lang="ts">
import type { Producto, ProductosPaginados } from '~/types/producto'
import type { Marca } from '~/types/marca'
import type { Categoria } from '~/types/categoria'
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

type OrdenProductos = 'recomendados' | 'nombre' | 'precioAsc' | 'precioDesc'

const paginaActual = ref(1)

const busqueda = ref('')
const busquedaAplicada = ref('')
const errorCategoriaRuta = ref('')
const buscarMarca = ref('')
const marcasSeleccionadas = ref<number[]>([])
const categoriasSeleccionadas = ref<number[]>([])
const ordenSeleccionado = ref<OrdenProductos>('recomendados')
const mostrarDetalleProducto = ref(false)
const productoDetalle = ref<Producto | null>(null)
const route = useRoute()
const { user } = useUserSession()
const { agregar, listo: carritoListo, actualizando: actualizandoCarrito } = useCarrito()
const toast = useToast()
const puedeAgregarAlCarrito = computed(() =>
    user.value?.tipo_usuario === 'cliente' && carritoListo.value && !actualizandoCarrito.value
)

const {
    data: categorias,
    pending: cargandoCategorias,
    error: errorCategorias,
    refresh: refreshCategorias
} = await useFetch<Categoria[]>('/api/categorias')
async function aplicarCategoriaDeRuta(valor: unknown) {
    if (typeof valor !== 'string' || !valor.trim()) return
    if (errorCategorias.value) return

    const nombreCategoria = valor.trim().toLocaleLowerCase('es-CL')
    const categoria = (categorias.value ?? []).find(
        item => item.nom_categoria.toLocaleLowerCase('es-CL') === nombreCategoria
    )
    if (!categoria) {
        errorCategoriaRuta.value = `No encontramos la categoría "${valor}" en el catálogo.`
        return
    }

    errorCategoriaRuta.value = ''
    categoriasSeleccionadas.value = [categoria.cod_categoria]

    if (import.meta.client) {
        const query = { ...route.query }
        delete query.categoria
        await navigateTo({ path: route.path, query }, { replace: true })
    }
}

async function aplicarMarcaDeRuta(valor: unknown) {
    if (typeof valor !== 'string' || !/^\d+$/.test(valor)) return

    const codMarca = Number(valor)
    if (!Number.isSafeInteger(codMarca) || codMarca < 1) return

    marcasSeleccionadas.value = [codMarca]

    if (import.meta.client) {
        const query = { ...route.query }
        delete query.cod_marca
        await navigateTo({ path: route.path, query }, { replace: true })
    }
}

await aplicarCategoriaDeRuta(route.query.categoria)
await aplicarMarcaDeRuta(route.query.cod_marca)
watch(() => route.query.categoria, aplicarCategoriaDeRuta)
watch(() => route.query.cod_marca, aplicarMarcaDeRuta)

watch(busqueda, (texto, _anterior, onCleanup) => {
    const temporizador = setTimeout(() => {
        busquedaAplicada.value = texto.trim()
    }, 300)
    onCleanup(() => clearTimeout(temporizador))
})

const parametrosCatalogo = computed(() => ({
    pagina: paginaActual.value,
    busqueda: busquedaAplicada.value || undefined,
    cod_marcas: marcasSeleccionadas.value.length ? marcasSeleccionadas.value.join(',') : undefined,
    cod_categorias: categoriasSeleccionadas.value.length ? categoriasSeleccionadas.value.join(',') : undefined,
    orden: ordenSeleccionado.value
}))

const {
    data: resultadoCatalogo,
    pending: cargandoProductos,
    error: errorProductos,
    refresh: refreshCatalogo
} = await useFetch<ProductosPaginados>('/api/productos/catalogo', { query: parametrosCatalogo })
const {
    data: marcas,
    pending: cargandoMarcas,
    error: errorMarcas,
    refresh: refreshMarcas
} = await useFetch<Marca[]>('/api/marcas')

const errorCatalogo = computed(() => errorProductos.value || errorMarcas.value || errorCategorias.value)
const mostrarErrorCatalogo = computed(() => Boolean(errorCatalogo.value || errorCategoriaRuta.value))
const cargandoCatalogo = computed(() => cargandoProductos.value || cargandoMarcas.value || cargandoCategorias.value)
const productosFiltrados = computed(() => resultadoCatalogo.value?.productos ?? [])
const totalProductosFiltrados = computed(() => resultadoCatalogo.value?.total ?? 0)
const totalPaginas = computed(() => resultadoCatalogo.value?.totalPaginas ?? 0)
const productosPorPagina = computed(() => resultadoCatalogo.value?.porPagina ?? 40)
const nombresCategoriasSeleccionadas = computed(() =>
    (categorias.value ?? [])
        .filter(categoria => categoriasSeleccionadas.value.includes(categoria.cod_categoria))
        .map(categoria => categoria.nom_categoria)
)
const tituloCatalogo = computed(() => {
    if (busqueda.value.trim()) return `Búsqueda: ${busqueda.value.trim()}`
    if (nombresCategoriasSeleccionadas.value.length) {
        return `Productos de ${nombresCategoriasSeleccionadas.value.join(', ')}`
    }
    if (typeof route.query.categoria === 'string') {
        return `Productos de ${route.query.categoria}`
    }
    return 'Todos los productos'
})
const vacioPorCategoria = computed(() =>
    categoriasSeleccionadas.value.length > 0
    && !busquedaAplicada.value
    && marcasSeleccionadas.value.length === 0
)
const tituloEstadoVacio = computed(() =>
    vacioPorCategoria.value
        ? `Aún no hay productos en ${nombresCategoriasSeleccionadas.value.join(', ')}`
        : 'No encontramos productos'
)
const descripcionEstadoVacio = computed(() =>
    vacioPorCategoria.value
        ? 'Prueba nuevamente más adelante o vuelve a ver todas las categorías.'
        : 'Prueba con otro término o modifica los filtros seleccionados.'
)
const marcasFiltradas = computed(() => {
    const texto = buscarMarca.value.trim().toLocaleLowerCase('es-CL')
    return (marcas.value ?? []).filter((marca) => marca.nom_marca.toLocaleLowerCase('es-CL').includes(texto))
})

watch([busquedaAplicada, marcasSeleccionadas, categoriasSeleccionadas, ordenSeleccionado], () => {
    paginaActual.value = 1
})

watch(() => resultadoCatalogo.value?.pagina, (pagina) => {
    if (pagina && pagina !== paginaActual.value) {
        paginaActual.value = pagina
    }
})

const totalFiltrosActivos = computed(() =>
    marcasSeleccionadas.value.length
    + categoriasSeleccionadas.value.length
    + Number(busqueda.value.trim().length > 0)
)

function formatearPrecio(valor: number): string {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        maximumFractionDigits: 0
    }).format(valor)
}

function limpiarFiltros() {
    errorCategoriaRuta.value = ''
    busqueda.value = ''
    busquedaAplicada.value = ''
    buscarMarca.value = ''
    marcasSeleccionadas.value = []
    categoriasSeleccionadas.value = []
    ordenSeleccionado.value = 'recomendados'
    paginaActual.value = 1
}

async function reintentarCatalogo() {
    await Promise.all([refreshCategorias(), refreshMarcas(), refreshCatalogo()])
    if (!errorCategorias.value && route.query.categoria) {
        await aplicarCategoriaDeRuta(route.query.categoria)
    }
}

function volverAlCatalogo() {
    errorCategoriaRuta.value = ''
    return navigateTo('/productos')
}

function toggleCategoria(codCategoria: number) {
    errorCategoriaRuta.value = ''
    categoriasSeleccionadas.value = categoriasSeleccionadas.value.includes(codCategoria)
        ? categoriasSeleccionadas.value.filter((codigo) => codigo !== codCategoria)
        : [...categoriasSeleccionadas.value, codCategoria]
}

function estadoStock(producto: Producto) {
    if (producto.stock <= 0) return { texto: 'Agotado', clase: 'bg-red-100 text-red-700' }
    if (producto.stock <= producto.stock_critico) return { texto: 'Pocas unidades', clase: 'bg-amber-100 text-amber-800' }
    return { texto: 'Disponible', clase: 'bg-green-100 text-green-800' }
}

function abrirDetalle(producto: Producto) {
    productoDetalle.value = producto
    mostrarDetalleProducto.value = true
}

async function agregarAlCarrito(producto: Producto) {
    try {
        await agregar(producto.cod_producto)
        toast.add({ title: 'Agregado al carrito', description: `${producto.nom_producto} se agregó correctamente.` })
    } catch (error) {
        console.error('No se pudo agregar el producto al carrito.', error)
        toast.add({
            color: 'error',
            title: 'No se pudo agregar el producto',
            description: getApiErrorMessage(error, 'Intenta nuevamente.')
        })
    }
}
</script>

<template>
    <section class="space-y-6">
        <header class="flex flex-col gap-4 border-b-2 border-fondo-login pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
                <h1 class="text-2xl font-extrabold tracking-tight text-texto-login-admin">
                    {{ tituloCatalogo }}
                </h1>
                <p class="mt-1 text-sm text-texto/70">
                    {{ totalProductosFiltrados }} {{ totalProductosFiltrados === 1 ? 'producto' : 'productos' }}
                </p>
            </div>

            <div class="flex w-full flex-col gap-3 sm:flex-row lg:w-auto lg:items-center">
                <UInput id="buscar-productos" v-model="busqueda" icon="i-lucide-search" class="w-full sm:w-64"
                    placeholder="Buscar productos..."
                    :ui="{ base: 'bg-white text-texto-login-admin ring-1 ring-fondo-login focus-visible:ring-boton' }" />
                <label class="flex shrink-0 items-center gap-2 text-sm font-medium text-texto">
                    Ordenar
                    <select v-model="ordenSeleccionado"
                        class="rounded-lg border border-fondo-login bg-white px-3 py-2 text-sm text-texto shadow-sm focus:border-boton focus:outline-none focus:ring-2 focus:ring-boton/40">
                        <option value="recomendados">Recomendados</option>
                        <option value="nombre">Nombre</option>
                        <option value="precioAsc">Menor precio</option>
                        <option value="precioDesc">Mayor precio</option>
                    </select>
                </label>
            </div>
        </header>

        <div v-if="mostrarErrorCatalogo" class="space-y-3">
            <UAlert
                color="error"
                variant="subtle"
                :title="errorCategoriaRuta ? 'Categoría no disponible' : 'No se pudo cargar el catálogo'"
                :description="errorCategoriaRuta || getApiErrorMessage(errorCatalogo, 'Intenta recargar la página.')"
            />
            <div class="flex flex-wrap gap-3">
                <UButton
                    v-if="errorCatalogo"
                    class="bg-boton font-semibold text-texto-login-admin hover:bg-boton-hover"
                    @click="reintentarCatalogo"
                >
                    Reintentar
                </UButton>
                <UButton
                    v-if="errorCategoriaRuta"
                    class="bg-white font-semibold text-texto-login-admin ring-1 ring-fondo-login hover:bg-fondo-card"
                    @click="volverAlCatalogo"
                >
                    Ver todos los productos
                </UButton>
            </div>
        </div>

        <div v-else-if="cargandoCatalogo" class="rounded-2xl border border-fondo-login bg-white p-12 text-center text-texto/70">
            Cargando productos...
        </div>

        <div v-else class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
            <aside class="space-y-5">
                <NuxtLink to="/"
                    class="inline-flex items-center gap-2 text-sm font-semibold text-texto-login-admin underline decoration-boton decoration-2 underline-offset-4 hover:text-subtexto-login-admin">
                    <UIcon name="i-lucide-chevron-left" class="h-4 w-4" />
                    Volver
                </NuxtLink>

                <div class="space-y-4 rounded-xl border border-fondo-login bg-white p-4">
                    <div class="flex items-center justify-between border-b border-fondo-login pb-2">
                        <h2 class="font-bold text-texto-login-admin">Marcas</h2>
                        <button v-if="marcasSeleccionadas.length" type="button" aria-label="Limpiar marcas"
                            class="text-lg font-bold leading-none text-green-700 hover:text-green-900"
                            @click="marcasSeleccionadas = []">
                            −
                        </button>
                    </div>

                    <UInput v-model="buscarMarca" icon="i-lucide-search" class="w-full" placeholder="Buscar marca..."
                        :ui="{ base: 'bg-white text-texto-login-admin ring-1 ring-fondo-login focus-visible:ring-boton' }" />

                    <div v-if="marcasFiltradas.length" class="max-h-80 space-y-1 overflow-y-auto pr-1">
                        <label v-for="marca in marcasFiltradas" :key="marca.cod_marca"
                            class="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-2 text-sm text-texto transition-colors hover:bg-fondo-card">
                            <input v-model="marcasSeleccionadas" type="checkbox" :value="marca.cod_marca"
                                class="h-4 w-4 shrink-0 rounded border-fondo-login accent-boton focus:ring-boton">
                            <span class="min-w-0 flex-1 truncate">{{ marca.nom_marca }}</span>
                        </label>
                    </div>
                    <p v-else class="text-sm text-texto/60">No hay marcas que coincidan.</p>
                    <p class="text-xs text-texto/60">Puedes elegir más de una.</p>
                </div>

                <button v-if="totalFiltrosActivos > 0" type="button"
                    class="w-full rounded-lg border border-borde-login-admin bg-white px-3 py-2 text-sm font-semibold text-texto-login-admin transition-colors hover:bg-fondo-card"
                    @click="limpiarFiltros">
                    Limpiar todos los filtros
                </button>
            </aside>

            <div class="min-w-0">
                <nav v-if="(categorias ?? []).length" aria-label="Filtrar por categoría"
                    class="mb-5 flex gap-2 overflow-x-auto pb-2">
                    <button type="button" :aria-pressed="categoriasSeleccionadas.length === 0"
                        class="shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors"
                        :class="categoriasSeleccionadas.length === 0
                            ? 'border-boton bg-boton text-texto-login-admin'
                            : 'border-borde bg-white text-texto hover:bg-fondo-card'"
                        @click="categoriasSeleccionadas = []">
                        Todas las categorías
                    </button>
                    <button v-for="categoria in categorias" :key="categoria.cod_categoria" type="button"
                        :aria-pressed="categoriasSeleccionadas.includes(categoria.cod_categoria)"
                        class="shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors"
                        :class="categoriasSeleccionadas.includes(categoria.cod_categoria)
                            ? 'border-boton bg-boton text-texto-login-admin'
                            : 'border-borde bg-white text-texto hover:bg-fondo-card'"
                        @click="toggleCategoria(categoria.cod_categoria)">
                        {{ categoria.nom_categoria }}
                    </button>
                </nav>

                <div v-if="productosFiltrados.length" class="mb-4 flex items-center justify-between">
                    <p class="text-sm text-texto/70">
                        Mostrando
                        <span class="font-semibold text-texto-login-admin">
                            {{ (paginaActual - 1) * productosPorPagina + 1 }}–{{ Math.min(paginaActual * productosPorPagina, totalProductosFiltrados) }}
                        </span>
                        de {{ totalProductosFiltrados }} productos
                    </p>
                    <button v-if="totalFiltrosActivos > 0" type="button"
                        class="text-sm font-semibold text-texto-login-admin underline decoration-boton decoration-2 underline-offset-4 hover:text-subtexto-login-admin"
                        @click="limpiarFiltros">
                        Limpiar selección
                    </button>
                </div>

                <div v-if="productosFiltrados.length === 0"
                    class="rounded-2xl border border-fondo-login bg-white px-6 py-14 text-center shadow-sm">
                    <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-fondo-card text-texto-login-admin">
                        <UIcon name="i-lucide-search-x" class="h-7 w-7" />
                    </div>
                    <h2 class="mt-4 text-lg font-bold text-texto-login-admin">{{ tituloEstadoVacio }}</h2>
                    <p class="mt-1 text-sm text-texto/70">{{ descripcionEstadoVacio }}</p>
                    <UButton class="mt-5 bg-boton px-4 py-2 font-semibold text-texto-login-admin hover:bg-boton-hover"
                        @click="limpiarFiltros">
                        Limpiar búsqueda y filtros
                    </UButton>
                </div>

                <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <article v-for="producto in productosFiltrados" :key="producto.cod_producto"
                        class="flex min-w-0 flex-col overflow-hidden border-b border-fondo-login bg-white transition-shadow hover:shadow-sm">
                        <button type="button"
                            class="flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-boton"
                            :aria-label="`Ver detalle de ${producto.nom_producto}`" @click="abrirDetalle(producto)">
                            <div class="relative flex h-44 w-full items-center justify-center bg-white p-3">
                                <img :src="producto.imagen || '/img/default.jpg'" :alt="producto.nom_producto"
                                    class="h-full w-full object-contain" loading="lazy">
                                <span v-if="producto.stock <= 0"
                                    class="absolute left-3 top-3 rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
                                    Agotado
                                </span>
                            </div>

                            <div class="flex flex-1 flex-col p-4">
                                <p class="text-xs font-bold uppercase tracking-wide text-subtexto-login-admin">
                                    {{ producto.marca?.nom_marca ?? 'Sin marca' }}
                                </p>
                                <h2 class="mt-1 min-h-12 font-semibold leading-6 text-texto-login-admin">
                                    {{ producto.nom_producto }}
                                </h2>
                                <div v-if="producto.categorias?.length" class="mt-3 flex flex-wrap gap-1.5">
                                    <span v-for="relacion in producto.categorias" :key="relacion.cod_categoria"
                                        class="rounded-full bg-fondo-card px-2.5 py-1 text-xs font-medium text-texto">
                                        {{ relacion.categoria?.nom_categoria }}
                                    </span>
                                </div>

                                <div class="mt-auto flex items-center justify-between gap-2 pt-5">
                                    <p class="text-xl font-extrabold text-texto-login-admin">
                                        {{ formatearPrecio(producto.precio_unitario) }}
                                    </p>
                                    <span class="rounded-full px-2.5 py-1 text-xs font-semibold"
                                        :class="estadoStock(producto).clase">
                                        {{ estadoStock(producto).texto }}
                                    </span>
                                </div>
                            </div>
                        </button>

                        <button v-if="user?.tipo_usuario === 'cliente'" type="button"
                            :disabled="producto.stock <= 0 || !puedeAgregarAlCarrito"
                            class="mx-4 mb-4 mt-2 w-[calc(100%-2rem)] rounded-lg bg-boton px-4 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover disabled:cursor-not-allowed disabled:opacity-50"
                            @click="agregarAlCarrito(producto)">
                            Agregar
                        </button>
                    </article>
                </div>

                <div v-if="totalPaginas > 1 && productosFiltrados.length"
                    class="mt-8 flex flex-col items-center justify-between gap-3 sm:flex-row">
                    <p class="text-sm text-texto/70">
                        Página {{ paginaActual }} de {{ totalPaginas }}
                    </p>
                    <div class="flex items-center gap-3">
                        <button type="button" :disabled="paginaActual <= 1 || cargandoProductos"
                            class="rounded-lg bg-boton px-4 py-2 font-semibold text-texto-login-admin transition-colors hover:bg-boton-hover disabled:cursor-not-allowed disabled:opacity-50"
                            @click="paginaActual--">
                            Anterior
                        </button>
                        <button type="button" :disabled="paginaActual >= totalPaginas || cargandoProductos"
                            class="rounded-lg bg-boton px-4 py-2 font-semibold text-texto-login-admin transition-colors hover:bg-boton-hover disabled:cursor-not-allowed disabled:opacity-50"
                            @click="paginaActual++">
                            Siguiente
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <Popups v-model:open="mostrarDetalleProducto" :title="productoDetalle?.nom_producto ?? 'Detalle del producto'"
            :description="productoDetalle?.marca?.nom_marca ?? 'Información del producto'">
            <div v-if="productoDetalle" class="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                <div class="flex min-h-52 items-center justify-center rounded-xl bg-white p-4">
                    <img :src="productoDetalle.imagen || '/img/default.jpg'" :alt="productoDetalle.nom_producto"
                        class="max-h-72 w-full object-contain">
                </div>
                <div class="space-y-4">
                    <div class="flex flex-wrap gap-2">
                        <span class="rounded-full bg-white px-3 py-1 text-sm font-semibold text-texto-login-admin">
                            {{ productoDetalle.marca?.nom_marca ?? 'Sin marca' }}
                        </span>
                        <span class="rounded-full px-3 py-1 text-sm font-semibold"
                            :class="estadoStock(productoDetalle).clase">
                            {{ estadoStock(productoDetalle).texto }}
                        </span>
                    </div>
                    <div>
                        <h3 class="font-semibold text-texto-login-admin">Descripción</h3>
                        <p class="mt-1 whitespace-pre-line leading-relaxed text-texto/80">
                            {{ productoDetalle.desc_producto || 'Este producto no tiene una descripción disponible.' }}
                        </p>
                    </div>
                    <div v-if="productoDetalle.categorias?.length">
                        <h3 class="mb-2 font-semibold text-texto-login-admin">Categorías</h3>
                        <div class="flex flex-wrap gap-2">
                            <span v-for="relacion in productoDetalle.categorias" :key="relacion.cod_categoria"
                                class="rounded-full bg-white px-3 py-1 text-sm text-texto">
                                {{ relacion.categoria?.nom_categoria }}
                            </span>
                        </div>
                    </div>
                    <p class="border-t border-borde-login-admin pt-3 text-2xl font-extrabold text-texto-login-admin">
                        {{ formatearPrecio(productoDetalle.precio_unitario) }}
                    </p>
                    <button v-if="user?.tipo_usuario === 'cliente'" type="button"
                        :disabled="productoDetalle.stock <= 0 || !puedeAgregarAlCarrito"
                        class="mt-3 w-fit min-w-36 rounded-lg bg-boton px-6 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover disabled:cursor-not-allowed disabled:opacity-50"
                        @click="agregarAlCarrito(productoDetalle)">
                        Agregar
                    </button>
                </div>
            </div>
        </Popups>
    </section>
</template>
