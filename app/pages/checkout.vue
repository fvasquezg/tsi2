<script setup lang="ts">
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'
import type { Comuna } from '~/types/comuna'
import { puedeDespacharComuna } from '#shared/utils/coberturaComunas'
import { calcularMontosVenta } from '#shared/utils/ivaIncluido'

definePageMeta({
    middleware: ['cliente']
})

type PerfilClienteCheckout = {
    tipo_usuario: 'cliente'
    correo: string
    nombres: string
    ap_paterno: string
    ap_materno: string
    direccion: string
    cod_comuna: number
    comuna: string
    fono: string
}

type CuponAplicado = {
    codigo: string
    porcentaje_descuento: number
    descuento: number
}

type CompraRegistrada = {
    cod_venta: number
    total: number
    boleta_generada: boolean
}

const { data: perfil, pending: cargandoPerfil, error: errorPerfil } =
    await useFetch<PerfilClienteCheckout>('/api/cuenta')
const { data: comunas, pending: cargandoComunas, error: errorComunas } =
    await useFetch<Comuna[]>('/api/comunas')
const {
    items,
    subtotal,
    listo,
    cargando: cargandoCarrito,
    limpiarDespuesDeCompra
} = useCarrito()
const toast = useToast()

const tipoEntrega = ref<1 | 2>(1)
const metodoPago = ref<number>(1)
const direccionDespacho = ref('')
const codComunaDespacho = ref<number | null>(null)
const codigoCupon = ref('')
const cuponAplicado = ref<CuponAplicado | null>(null)
const aplicandoCupon = ref(false)
const errorCupon = ref('')
const confirmandoCompra = ref(false)
const errorCompra = ref('')
const compraRegistrada = ref<CompraRegistrada | null>(null)

const comunasDisponibles = computed(() =>
    (comunas.value ?? []).filter(comuna => comuna.activa)
)
const comunaSeleccionada = computed(() =>
    comunasDisponibles.value.find(comuna => comuna.cod_comuna === codComunaDespacho.value)
)
const nombresDias = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const rangoDiasDespacho = computed(() => {
    const comuna = comunaSeleccionada.value
    if (!comuna || comuna.dia_desde === null || comuna.dia_hasta === null) return null

    const desde = nombresDias[comuna.dia_desde]
    const hasta = nombresDias[comuna.dia_hasta]
    if (!desde || !hasta) return null
    if (comuna.dia_desde === comuna.dia_hasta) return `únicamente los ${desde}`
    return `de ${desde} a ${hasta}`
})
const mensajeDiasDespacho = computed(() => {
    const comuna = comunaSeleccionada.value
    if (!comuna || !rangoDiasDespacho.value) return null
    return `El despacho para ${comuna.nom_comuna} está disponible ${rangoDiasDespacho.value}.`
})
const mensajeDespachoNoDisponible = computed(() =>
    mensajeDiasDespacho.value ?? 'Selecciona una comuna con despacho habilitado.'
)
const despachoDisponible = computed(() =>
    Boolean(comunaSeleccionada.value && puedeDespacharComuna(
        comunaSeleccionada.value.dia_desde,
        comunaSeleccionada.value.dia_hasta
    ))
)
const costoEnvio = computed(() =>
    tipoEntrega.value === 1 && despachoDisponible.value ? comunaSeleccionada.value?.costo_envio ?? 0 : 0
)
const descuento = computed(() => cuponAplicado.value
    ? Math.round(subtotal.value * cuponAplicado.value.porcentaje_descuento / 100)
    : 0)
const subtotalConDescuento = computed(() => subtotal.value - descuento.value)
const montosVenta = computed(() => calcularMontosVenta(subtotalConDescuento.value, costoEnvio.value))
const iva = computed(() => montosVenta.value.iva)
const total = computed(() => montosVenta.value.total)
const stockDisponible = computed(() => items.value.every(item => item.cantidad <= item.stock))
const puedeConfirmar = computed(() =>
    listo.value
    && items.value.length > 0
    && stockDisponible.value
    && Boolean(perfil.value)
    && (tipoEntrega.value === 2 || (
        despachoDisponible.value
        && Boolean(direccionDespacho.value.trim())
        && direccionDespacho.value.trim().length <= 100
    ))
)

watch([perfil, comunas], ([datos, lista]) => {
    if (!datos || !lista || codComunaDespacho.value !== null) return

    direccionDespacho.value = datos.direccion
    const comunaDelPerfil = lista.find(comuna =>
        comuna.cod_comuna === datos.cod_comuna && comuna.activa
    )
    codComunaDespacho.value = comunaDelPerfil?.cod_comuna ?? null
}, { immediate: true })

const metodosPago = [
    { label: 'Débito', value: 1 },
    { label: 'Crédito', value: 2 },
    { label: 'Transferencia', value: 3 },
    { label: 'Efectivo', value: 4 }
]

watch(codigoCupon, (codigo) => {
    if (cuponAplicado.value && codigo.trim() !== cuponAplicado.value.codigo) {
        cuponAplicado.value = null
    }
})

function formatearPrecio(valor: number): string {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        maximumFractionDigits: 0
    }).format(valor)
}

async function aplicarCupon() {
    errorCupon.value = ''
    cuponAplicado.value = null
    aplicandoCupon.value = true
    try {
        const resultado = await $fetch<CuponAplicado>('/api/cupones/validar', {
            method: 'POST',
            body: { codigo: codigoCupon.value }
        })
        cuponAplicado.value = resultado
        codigoCupon.value = resultado.codigo
    } catch (error: unknown) {
        errorCupon.value = getApiErrorMessage(error, 'No se pudo aplicar el cupón.')
    } finally {
        aplicandoCupon.value = false
    }
}

function quitarCupon() {
    codigoCupon.value = ''
    cuponAplicado.value = null
    errorCupon.value = ''
}

async function confirmarCompra() {
    errorCompra.value = ''
    confirmandoCompra.value = true
    try {
        const resultado = await $fetch<{
            ok: true
            cod_venta: number
            total: number
            boleta_generada: boolean
        }>('/api/ventas', {
            method: 'POST',
            body: {
                tipo_entrega: tipoEntrega.value,
                metodo_pago: metodoPago.value,
                ...(tipoEntrega.value === 1
                    ? {
                        direccion_venta: direccionDespacho.value.trim(),
                        cod_comuna: codComunaDespacho.value
                    }
                    : {}),
                ...(cuponAplicado.value ? { codigo_cupon: cuponAplicado.value.codigo } : {})
            }
        })
        compraRegistrada.value = {
            cod_venta: resultado.cod_venta,
            total: resultado.total,
            boleta_generada: resultado.boleta_generada
        }
        limpiarDespuesDeCompra()
        toast.add({
            title: 'Compra confirmada',
            description: `Tu pedido #${resultado.cod_venta} quedó registrado.`
        })
    } catch (error: unknown) {
        errorCompra.value = getApiErrorMessage(error, 'No se pudo confirmar la compra.')
    } finally {
        confirmandoCompra.value = false
    }
}
</script>

<template>
    <section class="space-y-6">
        <header class="border-b-2 border-fondo-login pb-4">
            <h1 class="text-2xl font-extrabold tracking-tight text-texto-login-admin">Confirmar compra</h1>
            <p class="mt-1 text-sm text-texto/70">Elige cómo recibir tu pedido y revisa el resumen antes de confirmar.</p>
        </header>

        <div v-if="compraRegistrada" class="mx-auto max-w-2xl rounded-2xl border border-green-300 bg-white p-8 text-center shadow-sm">
            <UIcon name="i-lucide-circle-check" class="mx-auto h-12 w-12 text-green-700" />
            <h2 class="mt-4 text-2xl font-bold text-texto-login-admin">¡Compra confirmada!</h2>
            <p class="mt-2 text-texto/70">Tu pedido #{{ compraRegistrada.cod_venta }} fue registrado.</p>
            <p class="mt-1 font-bold text-texto-login-admin">Total: {{ formatearPrecio(compraRegistrada.total) }}</p>
            <p v-if="compraRegistrada.boleta_generada" class="mt-2 text-sm text-green-800">
                La boleta PDF quedó guardada y disponible para descargar.
            </p>
            <UAlert
                v-else
                class="mt-4 text-left"
                color="warning"
                variant="subtle"
                title="La compra se registró, pero no se pudo generar el PDF ahora."
                description="Puedes intentar descargarlo desde Mis compras."
            />
            <div class="mt-6 flex flex-wrap justify-center gap-3">
                <a
                    :href="`/api/ventas/${compraRegistrada.cod_venta}/boleta`"
                    class="inline-flex rounded-lg bg-boton px-5 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton-hover"
                >
                    Descargar boleta
                </a>
                <NuxtLink
                    to="/misCompras"
                    class="inline-flex rounded-lg border border-boton px-5 py-2.5 font-bold text-texto-login-admin transition-colors hover:bg-boton/10"
                >
                    Mis compras
                </NuxtLink>
            </div>
        </div>

        <div v-else-if="cargandoPerfil || cargandoComunas || cargandoCarrito || !listo"
            class="rounded-2xl border border-fondo-login bg-white p-12 text-center text-texto/70">
            Cargando los datos de tu compra...
        </div>

        <div v-else-if="errorPerfil || errorComunas"
            class="rounded-2xl border border-fondo-login bg-white p-8 text-center">
            <UAlert
                color="error"
                variant="subtle"
                title="No se pudieron cargar los datos de compra"
                description="Intenta recargar la página. Si el problema continúa, revisa los datos de tu cuenta."
            />
            <NuxtLink to="/carrito" class="mt-5 inline-flex font-semibold text-texto-login-admin underline">
                Volver al carrito
            </NuxtLink>
        </div>

        <div v-else-if="items.length === 0" class="rounded-2xl border border-fondo-login bg-white p-10 text-center">
            <h2 class="text-lg font-bold text-texto-login-admin">Tu carrito está vacío</h2>
            <NuxtLink to="/productos" class="mt-4 inline-flex font-semibold text-texto-login-admin underline">
                Volver a productos
            </NuxtLink>
        </div>

        <div v-else class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div class="space-y-6">
                <section class="rounded-xl border border-fondo-login bg-white p-5 sm:p-6">
                    <h2 class="text-lg font-bold text-texto-login-admin">Modo de entrega</h2>
                    <div class="mt-4 grid gap-3 sm:grid-cols-2">
                        <button
                            type="button"
                            :aria-pressed="tipoEntrega === 1"
                            :disabled="comunasDisponibles.length === 0"
                            class="rounded-lg border px-4 py-3 text-left font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                            :class="tipoEntrega === 1 ? 'border-boton bg-boton/10 text-texto-login-admin' : 'border-fondo-login text-texto hover:bg-fondo-card'"
                            @click="tipoEntrega = 1"
                        >
                            Despacho
                            <span class="mt-1 block text-sm font-normal text-texto/70">
                                {{ comunasDisponibles.length ? 'A la dirección que indiques' : 'No hay comunas habilitadas' }}
                            </span>
                        </button>
                        <button
                            type="button"
                            :aria-pressed="tipoEntrega === 2"
                            class="rounded-lg border px-4 py-3 text-left font-semibold transition-colors"
                            :class="tipoEntrega === 2 ? 'border-boton bg-boton/10 text-texto-login-admin' : 'border-fondo-login text-texto hover:bg-fondo-card'"
                            @click="tipoEntrega = 2"
                        >
                            Retiro en tienda
                            <span class="mt-1 block text-sm font-normal text-texto/70">Sin costo de despacho</span>
                        </button>
                    </div>

                    <div v-if="tipoEntrega === 1 && perfil" class="mt-5 space-y-4 rounded-lg bg-fondo-card p-4">
                        <div>
                            <label for="direccion-despacho" class="mb-2 block text-sm font-semibold text-texto-login-admin">
                                Dirección de entrega
                            </label>
                            <UInput
                                id="direccion-despacho"
                                v-model="direccionDespacho"
                                maxlength="100"
                                autocomplete="street-address"
                                placeholder="Ingresa la dirección del pedido"
                                class="w-full"
                                :ui="{ base: 'bg-white text-texto-login-admin' }"
                            />
                        </div>
                        <div>
                            <label for="comuna-despacho" class="mb-2 block text-sm font-semibold text-texto-login-admin">
                                Comuna
                            </label>
                            <select
                                id="comuna-despacho"
                                v-model.number="codComunaDespacho"
                                class="w-full rounded-md bg-white px-3 py-2 text-texto-login-admin ring-1 ring-fondo-login focus:outline-none focus:ring-2 focus:ring-boton"
                            >
                                <option :value="null" disabled>Selecciona una comuna</option>
                                <option
                                    v-for="comuna in comunasDisponibles"
                                    :key="comuna.cod_comuna"
                                    :value="comuna.cod_comuna"
                                >
                                    {{ comuna.nom_comuna }} — {{ formatearPrecio(comuna.costo_envio) }}
                                </option>
                            </select>
                        </div>
                        <UAlert
                            v-if="!despachoDisponible"
                            color="warning"
                            variant="subtle"
                            title="Despacho no disponible"
                            :description="mensajeDespachoNoDisponible"
                            :ui="{ title: '!text-texto-login-admin', description: '!text-texto' }"
                        />
                        <UAlert
                            v-else-if="mensajeDiasDespacho"
                            color="info"
                            variant="subtle"
                            title="Días de despacho"
                            :description="mensajeDiasDespacho"
                        />
                        <div class="text-sm text-texto/80">
                            <p>
                                Recibe: {{ perfil.nombres }} {{ perfil.ap_paterno }} {{ perfil.ap_materno }}
                                ({{ perfil.fono }})
                            </p>
                        </div>
                    </div>

                    <div v-else-if="tipoEntrega === 2" class="mt-5 rounded-lg bg-fondo-card p-4">
                        <h3 class="font-semibold text-texto-login-admin">Retiro en tienda</h3>
                        <p class="mt-1 text-sm text-texto/70">No se agregará un costo de despacho a tu compra.</p>
                    </div>
                </section>

                <section class="rounded-xl border border-fondo-login bg-white p-5 sm:p-6">
                    <h2 class="text-lg font-bold text-texto-login-admin">Productos de tu pedido</h2>
                    <ul class="mt-3 divide-y divide-fondo-login">
                        <li v-for="item in items" :key="item.cod_producto" class="flex justify-between gap-4 py-3">
                            <div>
                                <p class="font-medium text-texto-login-admin">{{ item.nom_producto }}</p>
                                <p class="text-sm text-texto/70">{{ item.cantidad }} × {{ formatearPrecio(item.precio_unitario) }}</p>
                            </div>
                            <p class="shrink-0 font-semibold text-texto-login-admin">
                                {{ formatearPrecio(item.cantidad * item.precio_unitario) }}
                            </p>
                        </li>
                    </ul>
                    <UAlert
                        v-if="!stockDisponible"
                        class="mt-3"
                        color="warning"
                        variant="subtle"
                        title="Stock actualizado"
                        description="Hay productos cuya cantidad supera el stock disponible. Vuelve al carrito para ajustarla."
                    />
                </section>
            </div>

            <aside class="space-y-5 rounded-xl border border-fondo-login bg-white p-5">
                <section>
                    <h2 class="text-lg font-bold text-texto-login-admin">Ingresa un cupón de descuento</h2>
                    <div class="mt-3 flex gap-2">
                        <UInput
                            v-model="codigoCupon"
                            class="min-w-0 flex-1"
                            placeholder="Ej: DESCUENTO10"
                            maxlength="20"
                            :disabled="Boolean(cuponAplicado)"
                            :ui="{ base: 'bg-white text-texto-login-admin' }"
                        />
                        <UButton
                            v-if="!cuponAplicado"
                            :loading="aplicandoCupon"
                            :disabled="!codigoCupon.trim()"
                            class="bg-boton px-3 font-bold text-texto-login-admin hover:bg-boton-hover"
                            @click="aplicarCupon"
                        >
                            Aplicar
                        </UButton>
                        <UButton
                            v-else
                            color="error"
                            variant="outline"
                            @click="quitarCupon"
                        >
                            Quitar
                        </UButton>
                    </div>
                    <UAlert
                        v-if="cuponAplicado"
                        class="mt-3"
                        color="success"
                        variant="subtle"
                        :title="`Cupón ${cuponAplicado.codigo} aplicado`"
                        :description="`${cuponAplicado.porcentaje_descuento}% de descuento`"
                    />
                    <UAlert
                        v-if="errorCupon"
                        class="mt-3"
                        color="error"
                        variant="subtle"
                        title="No se pudo aplicar el cupón"
                        :description="errorCupon"
                    />
                </section>

                <section class="border-t border-fondo-login pt-4">
                    <h2 class="text-lg font-bold text-texto-login-admin">Resumen de compra</h2>
                    <dl class="mt-3 space-y-3 text-sm text-texto-login-admin">
                        <div class="flex justify-between gap-4">
                            <dt>Productos (IVA incluido)</dt>
                            <dd class="font-medium">{{ formatearPrecio(subtotal) }}</dd>
                        </div>
                        <div v-if="tipoEntrega === 1" class="flex justify-between gap-4">
                            <dt>Despacho</dt>
                            <dd class="font-medium">{{ formatearPrecio(costoEnvio) }}</dd>
                        </div>
                        <div v-if="descuento > 0" class="flex justify-between gap-4 text-green-800">
                            <dt>Descuento por cupón</dt>
                            <dd class="font-medium">−{{ formatearPrecio(descuento) }}</dd>
                        </div>
                        <div class="flex justify-between gap-4">
                            <dt>IVA incluido (19%, informativo)</dt>
                            <dd class="font-medium">{{ formatearPrecio(iva) }}</dd>
                        </div>
                        <div class="flex justify-between border-t border-fondo-login pt-3 text-base font-extrabold text-texto-login-admin">
                            <dt>Total</dt>
                            <dd>{{ formatearPrecio(total) }}</dd>
                        </div>
                    </dl>
                </section>

                <section>
                    <label class="mb-2 block text-sm font-semibold text-texto-login-admin" for="metodo-pago">
                        Medio de pago
                    </label>
                    <USelectMenu
                        id="metodo-pago"
                        v-model="metodoPago"
                        :items="metodosPago"
                        value-key="value"
                        label-key="label"
                        class="w-full"
                        :ui="{
                            base: 'bg-fondo-general/90 text-texto-formulario hover:bg-fondo-general hover:ring-boton transition-colors',
                            content: 'bg-fondo-card border border-fondo-login',
                            item: 'text-texto data-highlighted:before:bg-boton/30'
                        }"
                    />
                    <p class="mt-2 text-xs leading-relaxed text-texto/60">
                        El medio de pago quedará registrado en el pedido. Esta versión no procesa pagos en línea.
                    </p>
                </section>

                <UAlert
                    v-if="errorCompra"
                    color="error"
                    variant="subtle"
                    title="No se pudo confirmar la compra"
                    :description="errorCompra"
                />

                <div class="grid grid-cols-2 gap-3 border-t border-fondo-login pt-4">
                    <NuxtLink
                        to="/carrito"
                        class="inline-flex items-center justify-center rounded-lg border border-boton px-3 py-2.5 text-center text-sm font-bold text-texto-login-admin transition-colors hover:bg-boton/10"
                    >
                        Volver
                    </NuxtLink>
                    <UButton
                        :loading="confirmandoCompra"
                        :disabled="!puedeConfirmar || confirmandoCompra"
                        class="justify-center bg-boton px-3 py-2.5 text-sm font-bold text-texto-login-admin transition-colors hover:bg-boton-hover disabled:opacity-50"
                        @click="confirmarCompra"
                    >
                        Confirmar compra
                    </UButton>
                </div>
            </aside>
        </div>
    </section>
</template>
