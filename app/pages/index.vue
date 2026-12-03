<script setup lang="ts">
import type { Producto } from '~/types/producto'
import type { Marca } from '~/types/marca'
import type { Categoria } from '~/types/categoria'

const { data: productos } = await useFetch<Producto[]>('/api/productos')
const { data: marcas } = await useFetch<Marca[]>('/api/marcas')
const { data: categorias } = await useFetch<Categoria[]>('/api/categorias')

const totalProductos = computed(() => (productos.value ?? []).filter(p => p.activo !== false).length)
const totalMarcas = computed(() => marcas.value?.length ?? 0)
const totalCategorias = computed(() => categorias.value?.length ?? 0)
</script>

<template>
    <div class="space-y-16">

        <!-- HERO -->
        <section class="mx-auto max-w-3xl text-center space-y-6">
            <h1 class="text-4xl font-extrabold tracking-tight text-texto sm:text-6xl">
                Bienvenid@ a PetFood Cartagena
            </h1>
            <p class="text-lg leading-8 text-texto/70">
                Alimento y snacks de calidad para perros y gatos, con las mejores marcas y atención cercana en el
                corazón de Cartagena.
            </p>
            <UButton to="/productos"
                class="bg-boton hover:bg-boton-hover text-texto py-3 px-6 rounded-md font-bold transition-colors">
                Explorar catálogo
            </UButton>
        </section>

        <!-- ESTADÍSTICAS -->
        <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div class="rounded-2xl border border-fondo-login bg-fondo-card p-6 text-center">
                <p class="text-4xl font-extrabold text-texto">{{ totalProductos }}</p>
                <p class="mt-1 text-sm font-semibold text-texto/70">Productos disponibles</p>
            </div>
            <div class="rounded-2xl border border-fondo-login bg-fondo-card p-6 text-center">
                <p class="text-4xl font-extrabold text-texto">{{ totalMarcas }}</p>
                <p class="mt-1 text-sm font-semibold text-texto/70">Marcas</p>
            </div>
            <div class="rounded-2xl border border-fondo-login bg-fondo-card p-6 text-center">
                <p class="text-4xl font-extrabold text-texto">{{ totalCategorias }}</p>
                <p class="mt-1 text-sm font-semibold text-texto/70">Categorías</p>
            </div>
        </section>
    </div>
</template>