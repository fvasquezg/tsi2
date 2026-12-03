<script setup lang="ts">
import { z } from 'zod'
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

definePageMeta({
    layout: 'auth'
})

const validarLogin = z.object({
    correo: z.string().email('Debe ingresar un email válido.'),
    contrasena: z.string().min(1, 'Debe ingresar su contraseña.')
})

const colorFondoCamposFormulario = 'bg-fondo-login-admin/10 text-texto-login-admin/70 ring-2 ring-boton'
const iniciandoSesion = ref(false)
const errorFormulario = ref('')
const formularioLogin = reactive({
    correo: '',
    contrasena: ''
})

const { fetch: fetchSession } = useUserSession()

async function login() {
    iniciandoSesion.value = true
    errorFormulario.value = ''

    try {
        await $fetch('/api/auth/cliente/login', {
            method: 'POST',
            body: formularioLogin
        })
        await fetchSession()
        await navigateTo('/')
    } catch (error: unknown) {
        errorFormulario.value = getApiErrorMessage(error, 'No se pudo iniciar sesión')
    } finally {
        iniciandoSesion.value = false
    }
}
</script>

<template>
    <div class="relative flex min-h-screen items-center justify-center bg-fondo-login-admin px-4">
        <UButton to="/" icon="i-lucide-arrow-left" variant="ghost"
            class="absolute top-6 left-6 font-semibold text-texto-login-admin transition-colors hover:bg-fondo-login-admin/10">
            Volver al inicio
        </UButton>

        <div class="w-full max-w-sm rounded-2xl border-2 border-borde-login-admin bg-white px-6 py-8 shadow-2xl">
            <div class="flex flex-col items-center">
                <img src="~/assets/images/logo.webp" alt="Logo de PetFood Cartagena" class="w-16">
                <h1 class="py-2 text-3xl font-bold text-texto-login-admin">Iniciar sesión</h1>
                <p class="mb-4 text-center text-subtexto-login-admin">Accede a tu cuenta de cliente</p>
            </div>

            <UForm class="space-y-5" :state="formularioLogin" :schema="validarLogin" @submit="login">
                <UFormField label="Correo electrónico" name="correo" :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioLogin.correo" class="w-full" type="email"
                        placeholder="Ej: correo@gmail.com" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>

                <UFormField label="Contraseña" name="contrasena" :ui="{ label: 'text-texto-login-admin' }">
                    <UInput v-model="formularioLogin.contrasena" class="w-full" type="password"
                        placeholder="Ingresa tu contraseña" :ui="{ base: colorFondoCamposFormulario }" />
                </UFormField>

                <p v-if="errorFormulario" class="text-center text-sm text-red-500">
                    {{ errorFormulario }}
                </p>

                <UButton type="submit" :loading="iniciandoSesion"
                    class="w-full justify-center rounded-md bg-boton px-4 py-2 font-bold text-texto-login-admin hover:bg-boton-hover">
                    Iniciar sesión
                </UButton>
            </UForm>

            <p class="mt-5 text-center text-sm text-subtexto-login-admin">
                ¿Aún no tienes cuenta?
                <NuxtLink to="/registroCliente" class="font-semibold text-texto-login-admin underline">Regístrate
                </NuxtLink>
            </p>
            <p class="mt-3 text-center text-sm text-subtexto-login-admin">
                <NuxtLink to="/loginAdmin" class="font-semibold text-texto-login-admin underline">Acceso de
                    administración
                </NuxtLink>
            </p>
        </div>
    </div>
</template>
