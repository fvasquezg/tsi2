<script setup lang="ts">
await navigateTo(
    { path: '/productos', query: { categoria: 'Gatos' } },
    { replace: true }
)
</script>

<template>
    <p role="status" class="py-8 text-center text-texto/70">Cargando productos para gatos...</p>
</template>