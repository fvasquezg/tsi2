<script setup lang="ts">
definePageMeta({
    middleware: ['empleado']
})

await navigateTo('/gestorPedidos', { replace: true })
</script>
