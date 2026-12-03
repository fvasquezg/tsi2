<script setup lang="ts">
import { z } from 'zod'
import { diaSemanaChile, puedeDespacharComuna } from '#shared/utils/coberturaComunas'
import { calcularMontosVenta } from '#shared/utils/ivaIncluido'
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

definePageMeta({
    middleware: ['empleado']
})

type PedidoDetalle = {
    cod_venta: number
    fecha: string
    total_neto: number
    iva: number
    total: number
    estado: number
    metodo_pago: number
    tipo_entrega: number
    cliente: {
        id_cliente: number
        nombres: string
        ap_paterno: string
        ap_materno: string
        correo: string
        fono: string
    }
    cupon: { codigo: string; porcentaje_descuento: number } | null
    envio: {
        direccion_venta: string
        cod_comuna: number
        costo_envio: number
        comuna: { nom_comuna: string }
    } | null
    detalles: {
        cantidad: number
        precio_unitario: number
        subtotal: number
        producto: { nom_producto: string }
    }[]
}

type Comuna = {
    cod_comuna: number
    nom_comuna: string
    costo_envio: number
    dia_desde: number | null
    dia_hasta: number | null
    activa: boolean
}

const route = useRoute()
const toast = useToast()
const codVenta = computed(() => String(route.params.cod_venta))
const {
    data: pedido,
    pending: cargando,
    error,
    refresh
} = await useFetch<PedidoDetalle>(() => `/api/pedidos/${codVenta.value}`)
const { data: comunas } = await useFetch<Comuna[]>('/api/comunas')

const estados = [
    { value: 1, label: 'Preparando' },
    { value: 2, label: 'En reparto' },
    { value: 3, label: 'Entregado' },
    { value: 4, label: 'Devuelto' },
    { value: 5, label: 'Cancelado' }
]
const estadosEditables = estados.filter(estado => estado.value !== 5)
const metodosPago: Record<number, string> = {
    1: 'Débito',
    2: 'Crédito',
    3: 'Transferencia',
    4: 'Efectivo'
}
const estadoSeleccionado = ref<number | null>(null)
const direccion = ref('')
const comunaSeleccionada = ref<number | null>(null)
const nombres = ref('')
const apellidoPaterno = ref('')
const apellidoMaterno = ref('')
const telefono = ref('')
const editandoContacto = ref(false)
const guardandoEstado = ref(false)
const guardandoDespacho = ref(false)
const guardandoContacto = ref(false)
const cancelandoPedido = ref(false)
const mostrarConfirmacionCancelar = ref(false)
const errorEstado = ref('')
const errorDespacho = ref('')
const errorContacto = ref('')
const errorCancelacion = ref('')
const uiCampoContacto = {
    base: 'bg-fondo-general px-3 py-2 text-texto-login-admin ring-1 ring-fondo-login focus-visible:ring-boton'
}

watch(pedido, (valor) => {
    if (!valor) return
    estadoSeleccionado.value = valor.estado
    direccion.value = valor.envio?.direccion_venta ?? ''
    comunaSeleccionada.value = valor.envio?.cod_comuna ?? null
    nombres.value = valor.cliente.nombres
    apellidoPaterno.value = valor.cliente.ap_paterno
    apellidoMaterno.value = valor.cliente.ap_materno
    telefono.value = valor.cliente.fono
}, { immediate: true })

const comunasDespachables = computed(() =>
    (comunas.value ?? []).filter(comuna =>
        comuna.activa && puedeDespacharComuna(comuna.dia_desde, comuna.dia_hasta, diaSemanaChile())
    )
)
const despachoEditable = computed(() =>
    pedido.value?.tipo_entrega === 1
    && pedido.value.estado !== 3
    && pedido.value.estado !== 4
    && pedido.value.estado !== 5
)
const subtotalProductos = computed(() =>
    pedido.value?.detalles.reduce((total, detalle) => total + detalle.subtotal, 0) ?? 0
)
const descuentoAplicado = computed(() => pedido.value?.cupon
    ? Math.round(subtotalProductos.value * pedido.value.cupon.porcentaje_descuento / 100)
    : 0)
const montoIvaIncluido = computed(() =>
    calcularMontosVenta(subtotalProductos.value - descuentoAplicado.value).iva
)

const esquemaDespacho = z.object({
    direccion_venta: z.string().trim().min(1, 'Ingresa una dirección.').max(100, 'La dirección no puede superar 100 caracteres.'),
    cod_comuna: z.number({ message: 'Selecciona una comuna.' }).int().positive('Selecciona una comuna.')
})
const esquemaContacto = z.object({
    nombres: z.string().trim().min(1, 'Ingresa los nombres.').max(50, 'Los nombres no pueden superar 50 caracteres.'),
    ap_paterno: z.string().trim().min(1, 'Ingresa el apellido paterno.').max(30, 'El apellido paterno no puede superar 30 caracteres.'),
    ap_materno: z.string().trim().min(1, 'Ingresa el apellido materno.').max(30, 'El apellido materno no puede superar 30 caracteres.'),
    fono: z.string().trim().min(1, 'Ingresa un teléfono.').max(12, 'El teléfono no puede superar 12 caracteres.')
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

function nombreEstado(estado: number): string {
    return estados.find(item => item.value === estado)?.label ?? 'Desconocido'
}

async function guardarEstado() {
    if (!pedido.value || estadoSeleccionado.value === null) return
    guardandoEstado.value = true
    errorEstado.value = ''

    try {
        await $fetch(`/api/pedidos/${pedido.value.cod_venta}/estado`, {
            method: 'PATCH',
            body: { estado: estadoSeleccionado.value }
        })
        await refresh()
        toast.add({ color: 'success', title: 'Estado del pedido actualizado.' })
    } catch (error: unknown) {
        errorEstado.value = getApiErrorMessage(error, 'No se pudo actualizar el estado del pedido.')
    } finally {
        guardandoEstado.value = false
    }
}

async function guardarDespacho() {
    if (!pedido.value) return
    errorDespacho.value = ''
    const validacion = esquemaDespacho.safeParse({
        direccion_venta: direccion.value,
        cod_comuna: comunaSeleccionada.value
    })
    if (!validacion.success) {
        errorDespacho.value = validacion.error.issues[0]?.message ?? 'Revisa los datos de despacho.'
        return
    }

    guardandoDespacho.value = true
    try {
        await $fetch(`/api/pedidos/${pedido.value.cod_venta}/despacho`, {
            method: 'PUT',
            body: validacion.data
        })
        await refresh()
        toast.add({ color: 'success', title: 'Datos de despacho actualizados.' })
    } catch (error: unknown) {
        errorDespacho.value = getApiErrorMessage(error, 'No se pudieron actualizar los datos de despacho.')
    } finally {
        guardandoDespacho.value = false
    }
}

function iniciarEdicionContacto() {
    if (!pedido.value) return
    nombres.value = pedido.value.cliente.nombres
    apellidoPaterno.value = pedido.value.cliente.ap_paterno
    apellidoMaterno.value = pedido.value.cliente.ap_materno
    telefono.value = pedido.value.cliente.fono
    errorContacto.value = ''
    editandoContacto.value = true
}

function cancelarEdicionContacto() {
    if (!pedido.value) return
    nombres.value = pedido.value.cliente.nombres
    apellidoPaterno.value = pedido.value.cliente.ap_paterno
    apellidoMaterno.value = pedido.value.cliente.ap_materno
    telefono.value = pedido.value.cliente.fono
    errorContacto.value = ''
    editandoContacto.value = false
}

async function guardarContacto() {
    if (!pedido.value) return
    errorContacto.value = ''
    const validacion = esquemaContacto.safeParse({
        nombres: nombres.value,
        ap_paterno: apellidoPaterno.value,
        ap_materno: apellidoMaterno.value,
        fono: telefono.value
    })
    if (!validacion.success) {
        errorContacto.value = validacion.error.issues[0]?.message ?? 'Revisa los datos del cliente.'
        return
    }

    guardandoContacto.value = true
    try {
        const respuesta = await $fetch<{
            cliente: Pick<PedidoDetalle['cliente'], 'id_cliente' | 'nombres' | 'ap_paterno' | 'ap_materno' | 'fono'>
        }>(`/api/pedidos/${pedido.value.cod_venta}/cliente`, {
            method: 'PUT',
            body: validacion.data
        })
        pedido.value.cliente = { ...pedido.value.cliente, ...respuesta.cliente }
        editandoContacto.value = false
        toast.add({ color: 'success', title: 'Datos del cliente actualizados.' })
    } catch (error: unknown) {
        errorContacto.value = getApiErrorMessage(error, 'No se pudieron actualizar los datos del cliente.')
    } finally {
        guardandoContacto.value = false
    }
}

async function cancelarPedido() {
    if (!pedido.value) return
    errorCancelacion.value = ''
    cancelandoPedido.value = true
    try {
        await $fetch(`/api/pedidos/${pedido.value.cod_venta}/estado`, {
            method: 'PATCH',
            body: { estado: 5 }
        })
        mostrarConfirmacionCancelar.value = false
        await refresh()
        toast.add({ color: 'success', title: 'Pedido cancelado; el stock fue devuelto.' })
    } catch (error: unknown) {
        errorCancelacion.value = getApiErrorMessage(error, 'No se pudo cancelar el pedido.')
    } finally {
        cancelandoPedido.value = false
    }

    function abrirConfirmacionCancelacion() {
        errorCancelacion.value = ''
        mostrarConfirmacionCancelar.value = true
    }
}
</script>

<template>
    <section class="space-y-6">
        <NuxtLink to="/gestorPedidos" class="inline-flex items-center gap-2 font-semibold text-texto-login-admin hover:underline">
            <UIcon name="i-lucide-arrow-left" />
            Volver a pedidos
        </NuxtLink>

        <UAlert
            v-if="error"
            color="error"
            variant="subtle"
            title="No se pudo cargar el pedido"
            :description="getApiErrorMessage(error, 'Comprueba que el pedido exista e inténtalo nuevamente.')"
        />
        <div v-else-if="cargando || !pedido" class="rounded-2xl border border-fondo-login bg-white p-10 text-center text-texto/80">
            Cargando pedido...
        </div>

        <template v-else>
            <header class="flex flex-col justify-between gap-3 border-b-2 border-fondo-login pb-4 sm:flex-row sm:items-end">
                <div>
                    <h1 class="text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">PEDIDO #{{ pedido.cod_venta }}</h1>
                    <p class="mt-2 text-texto/80">Fecha: {{ formatearFecha(pedido.fecha) }}</p>
                </div>
                <span class="w-fit rounded-full bg-boton/15 px-3 py-1 text-sm font-bold text-texto-login-admin">
                    {{ nombreEstado(pedido.estado) }}
                </span>
            </header>

            <div class="grid gap-6 lg:grid-cols-2">
                <section class="space-y-4 rounded-xl border border-fondo-login bg-white p-5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h2 class="text-xl font-bold text-texto-login-admin">Cliente</h2>
                        <UButton
                            v-if="!editandoContacto"
                            type="button"
                            variant="outline"
                            class="border-boton text-texto-login-admin"
                            @click="iniciarEdicionContacto"
                        >
                            Editar contacto
                        </UButton>
                    </div>
                    <p class="text-sm text-texto/80">Cliente #{{ pedido.cliente.id_cliente }} · {{ pedido.cliente.correo }}</p>
                    <form v-if="editandoContacto" class="space-y-3" @submit.prevent="guardarContacto">
                        <p class="text-xs text-texto/70">Los cambios actualizarán el perfil del cliente y se reflejarán en sus pedidos.</p>
                        <label class="block space-y-2">
                            <span class="block text-sm font-semibold text-texto-login-admin">Nombres</span>
                            <UInput v-model="nombres" class="w-full" maxlength="50" autocomplete="given-name" :ui="uiCampoContacto" />
                        </label>
                        <label class="block space-y-2">
                            <span class="block text-sm font-semibold text-texto-login-admin">Apellido paterno</span>
                            <UInput v-model="apellidoPaterno" class="w-full" maxlength="30" autocomplete="family-name" :ui="uiCampoContacto" />
                        </label>
                        <label class="block space-y-2">
                            <span class="block text-sm font-semibold text-texto-login-admin">Apellido materno</span>
                            <UInput v-model="apellidoMaterno" class="w-full" maxlength="30" :ui="uiCampoContacto" />
                        </label>
                        <label class="block space-y-2">
                            <span class="block text-sm font-semibold text-texto-login-admin">Teléfono</span>
                            <UInput v-model="telefono" class="w-full" maxlength="12" type="tel" autocomplete="tel" :ui="uiCampoContacto" />
                        </label>
                        <UAlert v-if="errorContacto" color="error" variant="subtle" :description="errorContacto" />
                        <div class="flex flex-wrap gap-2">
                            <UButton
                                type="button"
                                variant="outline"
                                class="border-boton text-texto-login-admin"
                                :disabled="guardandoContacto"
                                @click="cancelarEdicionContacto"
                            >
                                Cancelar
                            </UButton>
                            <UButton
                                type="submit"
                                :loading="guardandoContacto"
                                :disabled="guardandoContacto"
                                class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover"
                            >
                                Guardar cambios
                            </UButton>
                        </div>
                    </form>
                    <template v-else>
                        <p class="font-semibold text-texto-login-admin">{{ pedido.cliente.nombres }} {{ pedido.cliente.ap_paterno }} {{ pedido.cliente.ap_materno }}</p>
                        <p class="text-sm text-texto/80">Teléfono: {{ pedido.cliente.fono }}</p>
                    </template>
                    <NuxtLink
                        :to="`/gestorClientes/${pedido.cliente.id_cliente}`"
                        class="inline-flex rounded-lg bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover"
                    >
                        Ver cliente
                    </NuxtLink>
                </section>

                <section class="space-y-4 rounded-xl border border-fondo-login bg-white p-5">
                    <h2 class="text-xl font-bold text-texto-login-admin">Estado del pedido</h2>
                    <template v-if="pedido.estado !== 5">
                        <label class="block space-y-1">
                            <span class="text-sm font-semibold text-texto-login-admin">Nuevo estado</span>
                            <select
                                v-model="estadoSeleccionado"
                                class="w-full rounded-md bg-fondo-general/90 px-3 py-2 text-texto-login-admin ring-1 ring-fondo-login focus:outline-none focus:ring-2 focus:ring-boton"
                            >
                                <option v-for="estado in estadosEditables" :key="estado.value" :value="estado.value">
                                    {{ estado.label }}
                                </option>
                            </select>
                        </label>
                        <UAlert v-if="errorEstado" color="error" variant="subtle" :description="errorEstado" />
                        <div class="flex flex-wrap gap-2">
                            <UButton
                                :loading="guardandoEstado"
                                :disabled="guardandoEstado || estadoSeleccionado === pedido.estado"
                                class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover disabled:opacity-50"
                                @click="guardarEstado"
                            >
                                Guardar estado
                            </UButton>
                            <UButton
                                v-if="pedido.estado === 1 || pedido.estado === 2"
                                class="bg-boton-eliminar font-bold text-white hover:bg-boton-eliminar-hover"
                                @click="abrirConfirmacionCancelacion"
                            >
                                Cancelar pedido
                            </UButton>
                        </div>
                    </template>
                    <UAlert
                        v-else
                        color="warning"
                        variant="subtle"
                        title="Pedido cancelado"
                        description="El registro se conserva en el historial y el stock se devolvió al inventario."
                    />
                </section>
            </div>

            <section class="space-y-4 rounded-xl border border-fondo-login bg-white p-5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h2 class="text-xl font-bold text-texto-login-admin">Despacho</h2>
                    <span class="text-sm text-texto/70">
                        {{ pedido.tipo_entrega === 1 ? 'A domicilio' : 'Retiro en tienda' }}
                    </span>
                </div>
                <template v-if="pedido.tipo_entrega === 1">
                    <form v-if="despachoEditable" class="grid gap-4 md:grid-cols-2" @submit.prevent="guardarDespacho">
                        <label class="flex flex-col gap-1">
                            <span class="text-sm font-semibold text-texto-login-admin">Dirección de despacho</span>
                            <UInput
                                v-model="direccion"
                                maxlength="100"
                                :ui="{ base: '!bg-white !text-texto-login-admin placeholder:text-subtexto-login-admin focus-visible:ring-boton' }"
                            />
                        </label>
                        <label class="block space-y-1">
                            <span class="text-sm font-semibold text-texto-login-admin">Comuna habilitada hoy</span>
                            <select
                                v-model="comunaSeleccionada"
                                class="w-full rounded-md bg-white px-3 py-2 text-texto-login-admin ring-1 ring-fondo-login focus:outline-none focus:ring-2 focus:ring-boton"
                            >
                                <option :value="null" disabled>Selecciona una comuna</option>
                                <option v-for="comuna in comunasDespachables" :key="comuna.cod_comuna" :value="comuna.cod_comuna">
                                    {{ comuna.nom_comuna }} · {{ formatearPrecio(comuna.costo_envio) }}
                                </option>
                            </select>
                        </label>
                        <UAlert v-if="errorDespacho" class="md:col-span-2" color="error" variant="subtle" :description="errorDespacho" />
                        <div class="md:col-span-2">
                            <UButton
                                type="submit"
                                :loading="guardandoDespacho"
                                :disabled="guardandoDespacho"
                                class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover"
                            >
                                Guardar despacho
                            </UButton>
                        </div>
                    </form>
                    <p v-else-if="pedido.envio" class="text-sm text-texto/80">
                        {{ pedido.envio.direccion_venta }}, {{ pedido.envio.comuna.nom_comuna }}
                        · Envío {{ formatearPrecio(pedido.envio.costo_envio) }}
                        · Los pedidos entregados, devueltos o cancelados no se pueden editar.
                    </p>
                    <p v-else class="text-sm text-texto/80">Este pedido no tiene datos de despacho registrados.</p>
                </template>
                <p v-else class="text-sm text-texto/80">El cliente retirará este pedido en la tienda.</p>
            </section>

            <section class="space-y-4 rounded-xl border border-fondo-login bg-white p-5">
                <h2 class="text-xl font-bold text-texto-login-admin">Productos</h2>
                <div class="divide-y divide-fondo-login">
                    <article v-for="(detalle, indice) in pedido.detalles" :key="`${detalle.producto.nom_producto}-${indice}`" class="flex flex-wrap justify-between gap-2 py-3">
                        <div>
                            <p class="font-semibold text-texto-login-admin">{{ detalle.producto.nom_producto }}</p>
                            <p class="text-sm text-texto/80">{{ detalle.cantidad }} × {{ formatearPrecio(detalle.precio_unitario) }}</p>
                        </div>
                        <p class="font-semibold text-texto-login-admin">{{ formatearPrecio(detalle.subtotal) }}</p>
                    </article>
                </div>
                <dl class="ml-auto grid max-w-sm grid-cols-2 gap-2 text-sm text-texto">
                    <dt>Productos (IVA incluido)</dt><dd class="text-right">{{ formatearPrecio(subtotalProductos) }}</dd>
                    <dt>Envío</dt><dd class="text-right">{{ formatearPrecio(pedido.envio?.costo_envio ?? 0) }}</dd>
                    <dt v-if="pedido.cupon">
                        Descuento {{ pedido.cupon.codigo }} ({{ pedido.cupon.porcentaje_descuento }}%)
                    </dt>
                    <dd v-if="pedido.cupon" class="text-right">-{{ formatearPrecio(descuentoAplicado) }}</dd>
                    <dt>IVA incluido ({{ pedido.iva }}%, informativo)</dt>
                    <dd class="text-right">{{ formatearPrecio(montoIvaIncluido) }}</dd>
                    <dt>Método de pago</dt><dd class="text-right">{{ metodosPago[pedido.metodo_pago] ?? 'No especificado' }}</dd>
                    <dt class="border-t border-fondo-login pt-2 font-bold">Total</dt>
                    <dd class="border-t border-fondo-login pt-2 text-right font-bold">{{ formatearPrecio(pedido.total) }}</dd>
                </dl>
            </section>
        </template>
        <Popups
            v-model:open="mostrarConfirmacionCancelar"
            title="Cancelar pedido"
            :description="`¿Confirmas la cancelación del pedido #${pedido?.cod_venta ?? ''}? El registro se conservará en la base de datos y las unidades volverán al inventario.`"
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
                    @click="mostrarConfirmacionCancelar = false"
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
