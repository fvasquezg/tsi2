<script setup lang="ts">
await navigateTo(
    { path: '/productos', query: { categoria: 'Perros' } },
    { replace: true }
)
</script>

<template>
    <p role="status" class="py-8 text-center text-texto/70">Cargando productos para perros...</p>
</template>