<script setup lang="ts">
import { z } from 'zod'
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'
import type { Comuna } from '~/types/comuna'

type PerfilCliente = {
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

type PerfilEmpleado = {
    tipo_usuario: 'empleado'
    correo: string
    nombres: string
    ap_paterno: string
    ap_materno: string
    tipo_cuenta: number
}

type Perfil = PerfilCliente | PerfilEmpleado

const { data: perfil, pending: cargandoPerfil, error: errorPerfil, refresh } = await useFetch<Perfil>('/api/cuenta')
const { data: comunas, pending: cargandoComunas, error: errorComunas } = await useFetch<Comuna[]>('/api/comunas')
const { fetch: fetchSession } = useUserSession()
const comunasActivas = computed(() => (comunas.value ?? []).filter((comuna) => comuna.activa))
const colorFondoCamposFormulario = 'bg-fondo-login-admin/10 text-texto-login-admin ring-2 ring-boton'

const validarCliente = z.object({
    correo: z.string().trim().email('Debe ingresar un email válido.').max(50, 'El correo no puede superar los 50 caracteres.'),
    nombres: z.string().trim().min(1, 'Debe ingresar sus nombres.').max(50, 'Los nombres no pueden superar los 50 caracteres.'),
    ap_paterno: z.string().trim().min(1, 'Debe ingresar su apellido paterno.').max(30, 'Los apellidos no pueden superar los 30 caracteres.'),
    ap_materno: z.string().trim().min(1, 'Debe ingresar su apellido materno.').max(30, 'Los apellidos no pueden superar los 30 caracteres.'),
    direccion: z.string().trim().min(1, 'Debe ingresar su dirección.').max(100, 'La dirección no puede superar los 100 caracteres.'),
    cod_comuna: z.number({ message: 'Selecciona una comuna válida.' }).int('Selecciona una comuna válida.').positive('Selecciona una comuna válida.'),
    fono: z.string().trim().min(1, 'Debe ingresar su teléfono.').max(12, 'El teléfono no puede superar los 12 caracteres.')
})
const validarEmpleado = z.object({
    correo: z.string().trim().email('Debe ingresar un email válido.').max(50, 'El correo no puede superar los 50 caracteres.'),
    nombres: z.string().trim().min(1, 'Debe ingresar sus nombres.').max(50, 'Los nombres no pueden superar los 50 caracteres.'),
    ap_paterno: z.string().trim().min(1, 'Debe ingresar su apellido paterno.').max(30, 'Los apellidos no pueden superar los 30 caracteres.'),
    ap_materno: z.string().trim().min(1, 'Debe ingresar su apellido materno.').max(30, 'Los apellidos no pueden superar los 30 caracteres.')
})
const validarContrasena = z.object({
    contrasenaActual: z.string().min(1, 'Ingresa tu contraseña actual.'),
    contrasenaNueva: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.'),
    confirmarContrasena: z.string()
}).refine((datos) => datos.contrasenaNueva === datos.confirmarContrasena, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmarContrasena']
})

const formularioPerfil = reactive({
    correo: '',
    nombres: '',
    ap_paterno: '',
    ap_materno: '',
    direccion: '',
    cod_comuna: 0,
    fono: ''
})
const formularioContrasena = reactive({
    contrasenaActual: '',
    contrasenaNueva: '',
    confirmarContrasena: ''
})
const editandoPerfil = ref(false)
const cambiandoContrasena = ref(false)
const guardandoPerfil = ref(false)
const guardandoContrasena = ref(false)
const errorFormulario = ref('')
const mensajeExito = ref('')

watch(perfil, (datos) => {
    if (!datos) return
    Object.assign(formularioPerfil, {
        correo: datos.correo,
        nombres: datos.nombres,
        ap_paterno: datos.ap_paterno,
        ap_materno: datos.ap_materno,
        direccion: datos.tipo_usuario === 'cliente' ? datos.direccion : '',
        cod_comuna: datos.tipo_usuario === 'cliente' ? datos.cod_comuna : 0,
        fono: datos.tipo_usuario === 'cliente' ? datos.fono : ''
    })
}, { immediate: true })

const nombreCompleto = computed(() => {
    if (!perfil.value) return ''
    return [perfil.value.nombres, perfil.value.ap_paterno, perfil.value.ap_materno].filter(Boolean).join(' ')
})
const tipoCuenta = computed(() => {
    if (perfil.value?.tipo_usuario === 'cliente') return 'Cliente'
    return perfil.value?.tipo_cuenta === 1 ? 'Administrador' : 'Empleado'
})

function cancelarEdicion() {
    editandoPerfil.value = false
    errorFormulario.value = ''
    mensajeExito.value = ''
    if (perfil.value) {
        Object.assign(formularioPerfil, {
            correo: perfil.value.correo,
            nombres: perfil.value.nombres,
            ap_paterno: perfil.value.ap_paterno,
            ap_materno: perfil.value.ap_materno,
            direccion: perfil.value.tipo_usuario === 'cliente' ? perfil.value.direccion : '',
            cod_comuna: perfil.value.tipo_usuario === 'cliente' ? perfil.value.cod_comuna : 0,
            fono: perfil.value.tipo_usuario === 'cliente' ? perfil.value.fono : ''
        })
    }
}

async function guardarPerfil() {
    if (!perfil.value) return
    guardandoPerfil.value = true
    errorFormulario.value = ''
    mensajeExito.value = ''
    try {
        const datos = perfil.value.tipo_usuario === 'cliente'
            ? validarCliente.parse(formularioPerfil)
            : validarEmpleado.parse(formularioPerfil)
        await $fetch('/api/cuenta', { method: 'PUT', body: datos })
        await fetchSession()
        await refresh()
        editandoPerfil.value = false
        mensajeExito.value = 'Tus datos se actualizaron correctamente.'
    } catch (error: unknown) {
        errorFormulario.value = getApiErrorMessage(error, 'No se pudieron actualizar tus datos.')
    } finally {
        guardandoPerfil.value = false
    }
}

async function guardarContrasena() {
    guardandoContrasena.value = true
    errorFormulario.value = ''
    mensajeExito.value = ''
    try {
        const datos = validarContrasena.parse(formularioContrasena)
        await $fetch('/api/cuenta/contrasena', {
            method: 'PUT',
            body: {
                contrasenaActual: datos.contrasenaActual,
                contrasenaNueva: datos.contrasenaNueva
            }
        })
        formularioContrasena.contrasenaActual = ''
        formularioContrasena.contrasenaNueva = ''
        formularioContrasena.confirmarContrasena = ''
        cambiandoContrasena.value = false
        mensajeExito.value = 'Tu contraseña se cambió correctamente.'
    } catch (error: unknown) {
        errorFormulario.value = getApiErrorMessage(error, 'No se pudo cambiar la contraseña.')
    } finally {
        guardandoContrasena.value = false
    }
}
</script>

<template>
    <section class="mx-auto max-w-4xl">
        <div class="mb-6">
            <p class="text-sm font-semibold uppercase tracking-[0.18em] text-subtexto-login-admin">Mi cuenta</p>
            <h1 class="mt-1 text-3xl font-bold text-texto-login-admin">Mis datos</h1>
        </div>

        <div v-if="cargandoPerfil" class="rounded-2xl border border-borde-login-admin bg-white p-8 text-center text-subtexto-login-admin shadow-sm">
            Cargando tus datos...
        </div>
        <div v-else-if="errorPerfil || !perfil" class="rounded-2xl border border-red-200 bg-white p-6 text-center text-red-600 shadow-sm">
            No se pudieron cargar los datos de tu cuenta.
        </div>
        <div v-else class="overflow-hidden rounded-2xl border border-borde-login-admin bg-white shadow-sm">
            <div class="flex flex-col gap-4 border-b border-borde-login-admin bg-fondo-card/60 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div class="flex items-center gap-4">
                    <div class="flex h-14 w-14 items-center justify-center rounded-full bg-boton text-2xl font-bold text-texto-login-admin">
                        {{ perfil.nombres.charAt(0).toUpperCase() }}
                    </div>
                    <div>
                        <h2 class="text-xl font-bold text-texto-login-admin">{{ nombreCompleto }}</h2>
                        <p class="text-sm text-subtexto-login-admin">{{ tipoCuenta }}</p>
                    </div>
                </div>
            </div>

            <div class="p-6 sm:p-8">
                <div class="mb-5 border-b border-borde-login-admin">
                    <h3 class="inline-block border-b-2 border-boton pb-3 font-semibold text-texto-login-admin">
                        Datos personales
                    </h3>
                </div>

                <dl v-if="!editandoPerfil" class="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                    <div>
                        <dt class="text-sm font-medium text-subtexto-login-admin">Nombres</dt>
                        <dd class="mt-1 font-semibold text-texto-login-admin">{{ perfil.nombres }}</dd>
                    </div>
                    <div>
                        <dt class="text-sm font-medium text-subtexto-login-admin">Correo electrónico</dt>
                        <dd class="mt-1 break-words font-semibold text-texto-login-admin">{{ perfil.correo }}</dd>
                    </div>
                    <div>
                        <dt class="text-sm font-medium text-subtexto-login-admin">Apellido paterno</dt>
                        <dd class="mt-1 font-semibold text-texto-login-admin">{{ perfil.ap_paterno }}</dd>
                    </div>
                    <div>
                        <dt class="text-sm font-medium text-subtexto-login-admin">Apellido materno</dt>
                        <dd class="mt-1 font-semibold text-texto-login-admin">{{ perfil.ap_materno }}</dd>
                    </div>
                    <template v-if="perfil.tipo_usuario === 'cliente'">
                        <div>
                            <dt class="text-sm font-medium text-subtexto-login-admin">Teléfono</dt>
                            <dd class="mt-1 font-semibold text-texto-login-admin">{{ perfil.fono }}</dd>
                        </div>
                        <div>
                            <dt class="text-sm font-medium text-subtexto-login-admin">Dirección</dt>
                            <dd class="mt-1 font-semibold text-texto-login-admin">{{ perfil.direccion }}</dd>
                        </div>
                        <div>
                            <dt class="text-sm font-medium text-subtexto-login-admin">Comuna</dt>
                            <dd class="mt-1 font-semibold text-texto-login-admin">{{ perfil.comuna }}</dd>
                        </div>
                    </template>
                    <div v-else>
                        <dt class="text-sm font-medium text-subtexto-login-admin">Tipo de cuenta</dt>
                        <dd class="mt-1 font-semibold text-texto-login-admin">{{ tipoCuenta }}</dd>
                    </div>
                </dl>

                <UForm v-else class="grid gap-4 sm:grid-cols-2" :state="formularioPerfil"
                    :schema="perfil.tipo_usuario === 'cliente' ? validarCliente : validarEmpleado" @submit="guardarPerfil">
                    <UFormField label="Correo electrónico" name="correo" :ui="{ label: 'text-texto-login-admin' }">
                        <UInput v-model="formularioPerfil.correo" class="w-full" type="email"
                            :ui="{ base: colorFondoCamposFormulario }" />
                    </UFormField>
                    <UFormField label="Nombres" name="nombres" :ui="{ label: 'text-texto-login-admin' }">
                        <UInput v-model="formularioPerfil.nombres" class="w-full"
                            :ui="{ base: colorFondoCamposFormulario }" />
                    </UFormField>
                    <UFormField label="Apellido paterno" name="ap_paterno" :ui="{ label: 'text-texto-login-admin' }">
                        <UInput v-model="formularioPerfil.ap_paterno" class="w-full"
                            :ui="{ base: colorFondoCamposFormulario }" />
                    </UFormField>
                    <UFormField label="Apellido materno" name="ap_materno" :ui="{ label: 'text-texto-login-admin' }">
                        <UInput v-model="formularioPerfil.ap_materno" class="w-full"
                            :ui="{ base: colorFondoCamposFormulario }" />
                    </UFormField>
                    <template v-if="perfil.tipo_usuario === 'cliente'">
                        <UFormField label="Teléfono" name="fono" :ui="{ label: 'text-texto-login-admin' }">
                            <UInput v-model="formularioPerfil.fono" class="w-full" type="tel" maxlength="12"
                                :ui="{ base: colorFondoCamposFormulario }" />
                        </UFormField>
                        <UFormField label="Dirección" name="direccion" :ui="{ label: 'text-texto-login-admin' }">
                            <UInput v-model="formularioPerfil.direccion" class="w-full"
                                :ui="{ base: colorFondoCamposFormulario }" />
                        </UFormField>
                        <UFormField class="sm:col-span-2" label="Comuna" name="cod_comuna"
                            :ui="{ label: 'text-texto-login-admin' }">
                            <select v-model.number="formularioPerfil.cod_comuna"
                                class="w-full rounded-md bg-fondo-login-admin/10 px-3 py-2 text-texto-login-admin/70 ring-2 ring-boton focus:outline-none">
                                <option :value="0" disabled>Selecciona tu comuna</option>
                                <option v-for="comuna in comunasActivas" :key="comuna.cod_comuna"
                                    :value="comuna.cod_comuna">
                                    {{ comuna.nom_comuna }}
                                </option>
                            </select>
                            <p v-if="cargandoComunas" class="mt-1 text-sm text-subtexto-login-admin">Cargando comunas...</p>
                            <p v-else-if="errorComunas" class="mt-1 text-sm text-red-500">No se pudieron cargar las comunas.</p>
                        </UFormField>
                    </template>

                    <p v-if="errorFormulario" class="text-sm text-red-600 sm:col-span-2">{{ errorFormulario }}</p>
                    <div class="flex flex-wrap gap-3 sm:col-span-2">
                        <UButton type="submit" :loading="guardandoPerfil"
                            class="rounded-lg bg-boton px-5 py-2 font-semibold text-texto-login-admin hover:bg-boton-hover">
                            Guardar cambios
                        </UButton>
                        <UButton type="button" variant="outline"
                            class="rounded-lg border-borde-login-admin bg-white px-5 py-2 font-semibold text-texto-login-admin hover:bg-fondo-card"
                            @click="cancelarEdicion">
                            Cancelar
                        </UButton>
                    </div>
                </UForm>

                <p v-if="!editandoPerfil && errorFormulario" class="mt-4 text-sm text-red-600">{{ errorFormulario }}</p>
                <p v-if="mensajeExito" class="mt-4 text-sm font-medium text-green-700">{{ mensajeExito }}</p>

                <div v-if="!editandoPerfil && !cambiandoContrasena" class="mt-8 flex flex-wrap gap-3">
                    <UButton variant="outline" icon="i-lucide-key-round"
                        class="rounded-lg border-boton px-4 py-2 font-semibold text-texto-login-admin hover:bg-fondo-card"
                        @click="cambiandoContrasena = true; errorFormulario = ''; mensajeExito = ''">
                        Cambiar contraseña
                    </UButton>
                    <UButton icon="i-lucide-user-round-pen"
                        class="rounded-lg bg-boton px-4 py-2 font-semibold text-texto-login-admin hover:bg-boton-hover"
                        @click="editandoPerfil = true; errorFormulario = ''; mensajeExito = ''">
                        Modificar mis datos
                    </UButton>
                </div>

                <UForm v-if="cambiandoContrasena" class="mt-8 grid gap-4 sm:grid-cols-2"
                    :state="formularioContrasena" :schema="validarContrasena" @submit="guardarContrasena">
                    <h3 class="font-semibold text-texto-login-admin sm:col-span-2">Cambiar contraseña</h3>
                    <UFormField label="Contraseña actual" name="contrasenaActual"
                        :ui="{ label: 'text-texto-login-admin' }">
                        <UInput v-model="formularioContrasena.contrasenaActual" class="w-full" type="password"
                            autocomplete="current-password" :ui="{ base: colorFondoCamposFormulario }" />
                    </UFormField>
                    <span class="hidden sm:block" />
                    <UFormField label="Nueva contraseña" name="contrasenaNueva"
                        :ui="{ label: 'text-texto-login-admin' }">
                        <UInput v-model="formularioContrasena.contrasenaNueva" class="w-full" type="password"
                            autocomplete="new-password" :ui="{ base: colorFondoCamposFormulario }" />
                    </UFormField>
                    <UFormField label="Confirmar nueva contraseña" name="confirmarContrasena"
                        :ui="{ label: 'text-texto-login-admin' }">
                        <UInput v-model="formularioContrasena.confirmarContrasena" class="w-full" type="password"
                            autocomplete="new-password" :ui="{ base: colorFondoCamposFormulario }" />
                    </UFormField>
                    <p v-if="errorFormulario" class="text-sm text-red-600 sm:col-span-2">{{ errorFormulario }}</p>
                    <div class="flex flex-wrap gap-3 sm:col-span-2">
                        <UButton type="submit" :loading="guardandoContrasena"
                            class="rounded-lg bg-boton px-5 py-2 font-semibold text-texto-login-admin hover:bg-boton-hover">
                            Guardar contraseña
                        </UButton>
                        <UButton type="button" variant="outline"
                            class="rounded-lg border-borde-login-admin bg-white px-5 py-2 font-semibold text-texto-login-admin hover:bg-fondo-card"
                            @click="cambiandoContrasena = false; errorFormulario = ''">
                            Cancelar
                        </UButton>
                    </div>
                </UForm>
            </div>
        </div>
    </section>
</template>
