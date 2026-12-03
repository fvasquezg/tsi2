<script setup lang="ts">
import { z } from 'zod'
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'
import type { Comuna } from '~/types/comuna'

definePageMeta({
    layout: 'auth'
})

const validarRegistro = z.object({
    correo: z.email('Debe ingresar un email válido.'),
    nombres: z.string().trim().min(1, 'Debe ingresar sus nombres.').max(50, 'Los nombres no pueden superar los 50 caracteres.'),
    ap_paterno: z.string().trim().min(1, 'Debe ingresar su apellido paterno.').max(30, 'Los apellidos no pueden superar los 30 caracteres.'),
    ap_materno: z.string().trim().min(1, 'Debe ingresar su apellido materno.').max(30, 'Los apellidos no pueden superar los 30 caracteres.'),
    direccion: z.string().trim().min(1, 'Debe ingresar su dirección.').max(100, 'La dirección no puede superar los 100 caracteres.'),
    cod_comuna: z.number({ message: 'Selecciona una comuna válida.' }).int('Selecciona una comuna válida.').positive('Selecciona una comuna válida.'),
    fono: z.string().trim().min(1, 'Debe ingresar su teléfono.').max(12, 'El teléfono no puede superar los 12 caracteres.'),
    contrasena: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.'),
    confirmarContrasena: z.string()
}).refine((datos) => datos.contrasena === datos.confirmarContrasena, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmarContrasena']
})

const colorFondoCamposFormulario = 'bg-fondo-login-admin/10 text-texto-login-admin/70 ring-2 ring-boton'
const { data: comunas, pending: cargandoComunas, error: errorComunas } = await useFetch<Comuna[]>('/api/comunas')
const comunasActivas = computed(() => (comunas.value ?? []).filter((comuna) => comuna.activa))

const formularioRegistro = reactive({
    correo: '',
    nombres: '',
    ap_paterno: '',
    ap_materno: '',
    direccion: '',
    cod_comuna: 0,
    fono: '',
    contrasena: '',
    confirmarContrasena: ''
})
const registrando = ref(false)
const errorFormulario = ref('')
const { fetch: fetchSession } = useUserSession()

async function registrar() {
    registrando.value = true
    errorFormulario.value = ''

    try {
        const { confirmarContrasena: _confirmarContrasena, ...datosCliente } = formularioRegistro
        await $fetch('/api/auth/cliente/registro', {
            method: 'POST',
            body: datosCliente
        })
        await fetchSession()
        await navigateTo('/')
    } catch (error: unknown) {
        errorFormulario.value = getApiErrorMessage(error, 'No se pudo crear la cuenta')
    } finally {
        registrando.value = false
    }
}
</script>

<template>
    <div class="relative flex min-h-screen items-center justify-center bg-fondo-login-admin px-4 py-20">
        <UButton to="/" icon="i-lucide-arrow-left" variant="ghost"
            class="absolute top-6 left-6 font-semibold text-texto-login-admin transition-colors hover:bg-fondo-login-admin/10">
            Volver al inicio
        </UButton>

        <div class="w-full max-w-2xl rounded-2xl border-2 border-borde-login-admin bg-white px-6 py-8 shadow-2xl">
            <div class="mb-6 flex flex-col items-center">
                <img src="~/assets/images/logo.webp" alt="Logo de PetFood Cartagena" class="w-16">
                <h1 class="py-2 text-3xl font-bold text-texto-login-admin">Crear cuenta de cliente</h1>
                <p class="text-center text-subtexto-login-admin">Completa tus datos para registrarte</p>
            </div>

            <UForm class="grid gap-4 sm:grid-cols-2" :state="formularioRegistro" :schema="validarRegistro"
                @submit="registrar">
                <UFormField class="sm:col-span-2" label="Correo electrónico" name="correo"
                    :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioRegistro.correo" class="w-full" type="email"
                        placeholder="Ej: correo@gmail.com" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>

                <UFormField label="Nombres" name="nombres" :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioRegistro.nombres" class="w-full"
                        :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField label="Apellido paterno" name="ap_paterno" :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioRegistro.ap_paterno" class="w-full"
                        :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField label="Apellido materno" name="ap_materno" :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioRegistro.ap_materno" class="w-full"
                        :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField label="Teléfono" name="fono" :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioRegistro.fono" class="w-full" type="tel" maxlength="12"
                        :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField class="sm:col-span-2" label="Dirección" name="direccion"
                    :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioRegistro.direccion" class="w-full"
                        :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField class="sm:col-span-2" label="Comuna" name="cod_comuna"
                    :ui="{ label: 'text-texto-login-admin' }">
                    <select v-model.number="formularioRegistro.cod_comuna"
                        class="w-full rounded-md bg-fondo-login-admin/10 px-3 py-2 text-texto-login-admin/70 ring-2 ring-boton focus:outline-none">
                        <option :value="0" disabled>Selecciona tu comuna</option>
                        <option v-for="comuna in comunasActivas" :key="comuna.cod_comuna" :value="comuna.cod_comuna">
                            {{ comuna.nom_comuna }}
                        </option>
                    </select>
                    <p v-if="cargandoComunas" class="mt-1 text-sm text-subtexto-login-admin">Cargando comunas...</p>
                    <p v-else-if="errorComunas" class="mt-1 text-sm text-red-500">No se pudieron cargar las comunas.</p>
                    <p v-else-if="comunasActivas.length === 0" class="mt-1 text-sm text-red-500">
                        No hay comunas habilitadas para el registro.
                    </p>
                </UFormField>
                <UFormField label="Contraseña" name="contrasena" :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioRegistro.contrasena" class="w-full" type="password"
                        autocomplete="new-password" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>
                <UFormField label="Confirmar contraseña" name="confirmarContrasena"
                    :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioRegistro.confirmarContrasena" class="w-full" type="password"
                        autocomplete="new-password" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>

                <p v-if="errorFormulario" class="text-center text-sm text-red-500 sm:col-span-2">
                    {{ errorFormulario }}
                </p>

                <div class="sm:col-span-2">
                    <UButton type="submit" :loading="registrando"
                        :disabled="cargandoComunas || !!errorComunas || comunasActivas.length === 0"
                        class="w-full justify-center rounded-md bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover">
                        Crear cuenta
                    </UButton>
                </div>
            </UForm>

            <p class="mt-5 text-center text-sm text-subtexto-login-admin">
                ¿Ya tienes cuenta?
                <NuxtLink to="/login" class="font-semibold text-texto-login-admin underline">Inicia sesión</NuxtLink>
            </p>
        </div>
    </div>
</template>
