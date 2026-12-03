<script setup lang="ts">
import { z } from 'zod'
import type { Comuna } from '~/types/comuna'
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
    cod_comuna: number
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
const { user } = useUserSession()
const esAdministrador = computed(() =>
    user.value?.tipo_usuario === 'empleado' && user.value.tipo_cuenta === 1
)
const toast = useToast()
const parametrosClientes = computed(() => ({
    pagina: paginaActual.value,
    busqueda: busqueda.value.trim() || undefined
}))
const {
    data: resultado,
    pending: cargando,
    error,
    refresh
} = await useFetch<ClientesPaginados>('/api/clientes/paginado', { query: parametrosClientes })
const {
    data: comunas,
    pending: cargandoComunas,
    error: errorComunas
} = await useFetch<Comuna[]>('/api/comunas')

const clientes = computed(() => resultado.value?.clientes ?? [])
const totalClientes = computed(() => resultado.value?.total ?? 0)
const porPagina = computed(() => resultado.value?.porPagina ?? 20)
const totalPaginas = computed(() => resultado.value?.totalPaginas ?? 0)
const colorTextoFormulario = 'text-texto-login-admin'
const colorFondoCamposFormulario = 'bg-fondo-login-admin/10 text-texto-login-admin ring-2 ring-boton'

const validarEdicionCliente = z.object({
    correo: z.email('Ingresa un correo válido.').max(50, 'Máximo 50 caracteres.'),
    nombres: z.string().trim().min(1, 'Ingresa los nombres.').max(50, 'Máximo 50 caracteres.'),
    ap_paterno: z.string().trim().min(1, 'Ingresa el apellido paterno.').max(30, 'Máximo 30 caracteres.'),
    ap_materno: z.string().trim().min(1, 'Ingresa el apellido materno.').max(30, 'Máximo 30 caracteres.'),
    direccion: z.string().trim().min(1, 'Ingresa la dirección.').max(100, 'Máximo 100 caracteres.'),
    cod_comuna: z.number({ message: 'Selecciona una comuna válida.' }).int('Selecciona una comuna válida.').positive('Selecciona una comuna válida.'),
    fono: z.string().trim().min(1, 'Ingresa el teléfono.').max(12, 'Máximo 12 caracteres.'),
    activa: z.boolean()
})
const validarCambioContrasena = z.object({
    contrasenaNueva: z.string()
        .min(8, 'La contraseña debe tener al menos 8 caracteres.')
        .max(72, 'La contraseña no puede superar 72 caracteres.'),
    confirmarContrasena: z.string()
}).refine(datos => datos.contrasenaNueva === datos.confirmarContrasena, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmarContrasena']
})

const mostrarFormularioEditar = ref(false)
const clienteEditando = ref<Cliente | null>(null)
const guardandoEdicion = ref(false)
const errorEdicion = ref('')
const formularioEditar = reactive({
    correo: '',
    nombres: '',
    ap_paterno: '',
    ap_materno: '',
    direccion: '',
    cod_comuna: 0,
    fono: '',
    activa: true
})

const mostrarFormularioContrasena = ref(false)
const clienteParaContrasena = ref<Cliente | null>(null)
const guardandoContrasena = ref(false)
const errorContrasena = ref('')
const formularioContrasena = reactive({
    contrasenaNueva: '',
    confirmarContrasena: ''
})

watch(mostrarFormularioContrasena, (abierto) => {
    if (abierto) return
    clienteParaContrasena.value = null
    formularioContrasena.contrasenaNueva = ''
    formularioContrasena.confirmarContrasena = ''
    errorContrasena.value = ''
}, { flush: 'sync' })

watch(busqueda, () => {
    paginaActual.value = 1
})
watch(() => resultado.value?.pagina, (pagina) => {
    if (pagina && pagina !== paginaActual.value) paginaActual.value = pagina
})

function abrirFormularioEditar(cliente: Cliente) {
    clienteEditando.value = cliente
    Object.assign(formularioEditar, {
        correo: cliente.correo,
        nombres: cliente.nombres,
        ap_paterno: cliente.ap_paterno,
        ap_materno: cliente.ap_materno,
        direccion: cliente.direccion,
        cod_comuna: cliente.cod_comuna,
        fono: cliente.fono,
        activa: cliente.activa
    })
    errorEdicion.value = ''
    mostrarFormularioEditar.value = true
}

function cerrarFormularioEditar() {
    mostrarFormularioEditar.value = false
    clienteEditando.value = null
    errorEdicion.value = ''
}

async function guardarEdicionCliente() {
    if (!clienteEditando.value) return
    guardandoEdicion.value = true
    errorEdicion.value = ''

    try {
        await $fetch(`/api/clientes/${clienteEditando.value.id_cliente}`, {
            method: 'PUT',
            body: { ...formularioEditar }
        })
        cerrarFormularioEditar()
        await refresh()
        toast.add({ color: 'success', title: 'Datos del cliente actualizados.' })
    } catch (error: unknown) {
        errorEdicion.value = getApiErrorMessage(error, 'No se pudieron actualizar los datos del cliente.')
    } finally {
        guardandoEdicion.value = false
    }
}

function abrirFormularioContrasena(cliente: Cliente) {
    clienteParaContrasena.value = cliente
    formularioContrasena.contrasenaNueva = ''
    formularioContrasena.confirmarContrasena = ''
    errorContrasena.value = ''
    mostrarFormularioContrasena.value = true
}

function cerrarFormularioContrasena() {
    mostrarFormularioContrasena.value = false
}

async function guardarContrasenaCliente() {
    if (!clienteParaContrasena.value) return
    guardandoContrasena.value = true
    errorContrasena.value = ''

    try {
        await $fetch(`/api/clientes/${clienteParaContrasena.value.id_cliente}/contrasena`, {
            method: 'PUT',
            body: { contrasenaNueva: formularioContrasena.contrasenaNueva }
        })
        cerrarFormularioContrasena()
        toast.add({ color: 'success', title: 'Contraseña del cliente actualizada.' })
    } catch (error: unknown) {
        errorContrasena.value = getApiErrorMessage(error, 'No se pudo cambiar la contraseña del cliente.')
    } finally {
        guardandoContrasena.value = false
    }
}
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
                <div class="flex shrink-0 flex-wrap gap-2">
                    <NuxtLink
                        :to="`/gestorClientes/${cliente.id_cliente}`"
                        class="inline-flex items-center justify-center rounded-lg bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover"
                    >
                        Ver historial
                    </NuxtLink>
                    <UButton
                        v-if="esAdministrador"
                        class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover"
                        @click="abrirFormularioEditar(cliente)"
                    >
                        Modificar datos
                    </UButton>
                    <UButton
                        v-if="esAdministrador"
                        class="bg-boton-eliminar font-bold text-white hover:bg-boton-eliminar-hover"
                        @click="abrirFormularioContrasena(cliente)"
                    >
                        Cambiar contraseña
                    </UButton>
                </div>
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

        <Popups v-if="esAdministrador" v-model:open="mostrarFormularioEditar" title="Modificar datos del cliente">
            <p v-if="clienteEditando" class="mb-4 text-sm text-texto-formulario">
                Cliente #{{ clienteEditando.id_cliente }} · La contraseña se modifica por separado.
            </p>
            <UForm
                class="grid gap-4 sm:grid-cols-2"
                :state="formularioEditar"
                :schema="validarEdicionCliente"
                @submit.prevent="guardarEdicionCliente"
            >
                <UFormField class="sm:col-span-2" label="Correo electrónico" name="correo" :ui="{ label: colorTextoFormulario }">
                    <UInput v-model="formularioEditar.correo" type="email" class="w-full" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField label="Nombres" name="nombres" :ui="{ label: colorTextoFormulario }">
                    <UInput v-model="formularioEditar.nombres" class="w-full" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField label="Apellido paterno" name="ap_paterno" :ui="{ label: colorTextoFormulario }">
                    <UInput v-model="formularioEditar.ap_paterno" class="w-full" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField label="Apellido materno" name="ap_materno" :ui="{ label: colorTextoFormulario }">
                    <UInput v-model="formularioEditar.ap_materno" class="w-full" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField label="Teléfono" name="fono" :ui="{ label: colorTextoFormulario }">
                    <UInput v-model="formularioEditar.fono" type="tel" maxlength="12" class="w-full" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField class="sm:col-span-2" label="Dirección" name="direccion" :ui="{ label: colorTextoFormulario }">
                    <UInput v-model="formularioEditar.direccion" class="w-full" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField label="Comuna" name="cod_comuna" :ui="{ label: colorTextoFormulario }">
                    <select
                        v-model="formularioEditar.cod_comuna"
                        class="w-full rounded-md bg-fondo-login-admin/10 px-3 py-2 text-texto-login-admin ring-2 ring-boton focus:outline-none focus:ring-2 focus:ring-boton"
                        :disabled="cargandoComunas || !!errorComunas"
                    >
                        <option v-for="comuna in comunas ?? []" :key="comuna.cod_comuna" :value="comuna.cod_comuna">
                            {{ comuna.nom_comuna }}{{ comuna.activa ? '' : ' (inactiva)' }}
                        </option>
                    </select>
                </UFormField>
                <UFormField label="Estado de la cuenta" name="activa" :ui="{ label: colorTextoFormulario }">
                    <select
                        v-model="formularioEditar.activa"
                        class="w-full rounded-md bg-fondo-login-admin/10 px-3 py-2 text-texto-login-admin ring-2 ring-boton focus:outline-none focus:ring-2 focus:ring-boton"
                    >
                        <option :value="true">Activa</option>
                        <option :value="false">Desactivada</option>
                    </select>
                </UFormField>
                <UAlert
                    v-if="errorComunas"
                    class="sm:col-span-2"
                    color="error"
                    variant="subtle"
                    title="No se pudieron cargar las comunas"
                    :description="getApiErrorMessage(errorComunas, 'Intenta nuevamente más tarde.')"
                />
                <UAlert
                    v-if="errorEdicion"
                    class="sm:col-span-2"
                    color="error"
                    variant="subtle"
                    title="No se pudieron guardar los cambios"
                    :description="errorEdicion"
                />
                <div class="flex justify-end gap-3 sm:col-span-2">
                    <UButton type="button" variant="outline" :disabled="guardandoEdicion" @click="cerrarFormularioEditar">
                        Volver
                    </UButton>
                    <UButton
                        type="submit"
                        class="bg-boton font-bold text-texto-login-admin hover:bg-boton-hover"
                        :loading="guardandoEdicion"
                        :disabled="guardandoEdicion || cargandoComunas || !!errorComunas"
                    >
                        Guardar cambios
                    </UButton>
                </div>
            </UForm>
        </Popups>

        <Popups
            v-if="esAdministrador"
            v-model:open="mostrarFormularioContrasena"
            title="Cambiar contraseña"
            :description="clienteParaContrasena
                ? `Establece una nueva contraseña para ${clienteParaContrasena.nombres} ${clienteParaContrasena.ap_paterno}.`
                : ''"
        >
            <UForm
                class="space-y-4"
                :state="formularioContrasena"
                :schema="validarCambioContrasena"
                @submit.prevent="guardarContrasenaCliente"
            >
                <UFormField label="Nueva contraseña" name="contrasenaNueva" :ui="{ label: colorTextoFormulario }">
                    <UInput
                        v-model="formularioContrasena.contrasenaNueva"
                        type="password"
                        autocomplete="new-password"
                        class="w-full"
                        :ui="{ base: colorFondoCamposFormulario }"
                    />
                </UFormField>
                <UFormField label="Confirmar nueva contraseña" name="confirmarContrasena" :ui="{ label: colorTextoFormulario }">
                    <UInput
                        v-model="formularioContrasena.confirmarContrasena"
                        type="password"
                        autocomplete="new-password"
                        class="w-full"
                        :ui="{ base: colorFondoCamposFormulario }"
                    />
                </UFormField>
                <UAlert
                    v-if="errorContrasena"
                    color="error"
                    variant="subtle"
                    title="No se pudo cambiar la contraseña"
                    :description="errorContrasena"
                />
                <div class="flex justify-end gap-3">
                    <UButton type="button" variant="outline" :disabled="guardandoContrasena" @click="cerrarFormularioContrasena">
                        Volver
                    </UButton>
                    <UButton
                        type="submit"
                        class="bg-boton-eliminar font-bold text-white hover:bg-boton-eliminar-hover"
                        :loading="guardandoContrasena"
                    >
                        Cambiar contraseña
                    </UButton>
                </div>
            </UForm>
        </Popups>
    </section>
</template>
