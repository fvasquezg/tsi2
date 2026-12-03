<script setup lang="ts">
import type { Marca } from '~/types/marca'
import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

const {
    data: marcas,
    pending: cargandoMarcas,
    error: errorMarcas
} = await useFetch<Marca[]>('/api/marcas')
</script>

<template>
    <section class="space-y-6">
        <header class="border-b-2 border-fondo-login pb-4">
            <h1 class="text-2xl font-extrabold tracking-tight text-texto-login-admin">Marcas</h1>
            <p class="mt-1 text-sm text-texto/70">Explora los productos de tus marcas favoritas.</p>
        </header>

        <div v-if="cargandoMarcas"
            class="rounded-2xl border border-fondo-login bg-white p-10 text-center text-texto/70">
            Cargando marcas...
        </div>

        <UAlert
            v-else-if="errorMarcas"
            color="error"
            variant="subtle"
            title="No se pudieron cargar las marcas"
            :description="getApiErrorMessage(errorMarcas, 'Intenta recargar la página.')"
        />

        <div v-else-if="!marcas?.length"
            class="rounded-2xl border border-fondo-login bg-white p-10 text-center text-texto/70">
            No hay marcas disponibles.
        </div>

        <div v-else class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            <NuxtLink
                v-for="marca in marcas"
                :key="marca.cod_marca"
                :to="{ path: '/productos', query: { cod_marca: String(marca.cod_marca) } }"
                :aria-label="`Ver productos de ${marca.nom_marca}`"
                class="group relative aspect-square overflow-hidden rounded-2xl border border-fondo-login bg-white transition-shadow hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-boton"
            >
                <img
                    v-if="marca.imagen"
                    :src="marca.imagen"
                    :alt="marca.nom_marca"
                    class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                >
                <div v-else class="flex h-full w-full items-center justify-center text-texto/40">
                    <UIcon name="i-lucide-image-off" class="size-12" />
                </div>
                <div class="absolute inset-x-0 bottom-0 bg-boton/90 px-3 py-2">
                    <p class="truncate text-center font-bold text-texto-login-admin">
                        {{ marca.nom_marca }}
                    </p>
                </div>
            </NuxtLink>
        </div>
    </section>
</template>