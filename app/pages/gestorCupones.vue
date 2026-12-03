<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { Cupon, CuponesPaginados } from '~/types/cupon'
import { fechaActualChile } from '#shared/utils/fechaChile'
import { z } from 'zod'

definePageMeta({
    middleware: ['empleado']
})

const validarCupon = z.object({
    codigo: z.string().trim().min(1, 'Debe ingresar el código').max(20, 'Máximo 20 caracteres'),
    porcentaje_descuento: z.coerce.number().int('Debe ser un número entero')
        .min(1, 'El descuento mínimo es 1%').max(100, 'El descuento máximo es 100%'),
    fecha_limite: z.string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Debe seleccionar una fecha límite')
        .refine(fecha => fecha >= fechaActualChile(), 'La fecha límite no puede ser anterior a hoy')
})

const paginaActual = ref(1)
const busqueda = ref('')
const parametrosCupones = computed(() => ({
    pagina: paginaActual.value,
    busqueda: busqueda.value.trim()
}))

const {
    data: resultadoCupones,
    pending: cargandoCupones,
    error: errorCupones,
    refresh
} = await useFetch<CuponesPaginados>('/api/cupones/paginado', {
    query: parametrosCupones
})

const cupones = computed(() => resultadoCupones.value?.cupones ?? [])
const totalCupones = computed(() => resultadoCupones.value?.total ?? 0)
const totalPaginas = computed(() => resultadoCupones.value?.totalPaginas ?? 0)
const cuponesPorPagina = computed(() => resultadoCupones.value?.porPagina ?? 20)
const colorTextoFormulario = 'text-texto-formulario'
const colorFondoCamposFormulario = 'bg-fondo-general/90 text-texto-formulario'

watch(busqueda, () => {
    paginaActual.value = 1
})

watch(() => resultadoCupones.value?.pagina, (pagina) => {
    if (pagina && pagina !== paginaActual.value) paginaActual.value = pagina
})

const mostrarFormularioAgregar = ref(false)
const guardandoNuevoCupon = ref(false)
const errorFormularioAgregar = ref('')
const formularioNuevoCupon = reactive({
    codigo: '',
    porcentaje_descuento: undefined as number | undefined,
    fecha_limite: ''
})

function reiniciarFormularioAgregar() {
    formularioNuevoCupon.codigo = ''
    formularioNuevoCupon.porcentaje_descuento = undefined
    formularioNuevoCupon.fecha_limite = ''
    errorFormularioAgregar.value = ''
}

function cerrarFormularioAgregar() {
    mostrarFormularioAgregar.value = false
    reiniciarFormularioAgregar()
}

async function guardarCupon() {
    guardandoNuevoCupon.value = true
    errorFormularioAgregar.value = ''

    try {
        await $fetch('/api/cupones', {
            method: 'POST',
            body: formularioNuevoCupon
        })
        cerrarFormularioAgregar()
        paginaActual.value = 1
        await refresh()
        useToast().add({
            duration: 3000,
            title: 'Agregado correctamente',
            description: 'El cupón ha sido agregado correctamente.'
        })
    } catch (error: unknown) {
        errorFormularioAgregar.value = getApiErrorMessage(error, 'No se pudo agregar el cupón.')
    } finally {
        guardandoNuevoCupon.value = false
    }
}

const mostrarFormularioEditar = ref(false)
const guardandoCuponEditado = ref(false)
const errorFormularioEditar = ref('')
const cuponEditando = ref<Cupon | null>(null)
const formularioEditarCupon = reactive({
    codigo: '',
    porcentaje_descuento: undefined as number | undefined,
    fecha_limite: ''
})

function abrirFormularioEditar(cupon: Cupon) {
    cuponEditando.value = cupon
    formularioEditarCupon.codigo = cupon.codigo
    formularioEditarCupon.porcentaje_descuento = cupon.porcentaje_descuento
    formularioEditarCupon.fecha_limite = cupon.fecha_limite.slice(0, 10)
    errorFormularioEditar.value = ''
    mostrarFormularioEditar.value = true
}

function cerrarFormularioEditar() {
    mostrarFormularioEditar.value = false
    cuponEditando.value = null
    formularioEditarCupon.codigo = ''
    formularioEditarCupon.porcentaje_descuento = undefined
    formularioEditarCupon.fecha_limite = ''
    errorFormularioEditar.value = ''
}

async function guardarEdicionCupon() {
    if (!cuponEditando.value) return

    guardandoCuponEditado.value = true
    errorFormularioEditar.value = ''
    try {
        await $fetch(`/api/cupones/${cuponEditando.value.cod_cupon}`, {
            method: 'PUT',
            body: formularioEditarCupon
        })
        cerrarFormularioEditar()
        await refresh()
        useToast().add({
            duration: 3000,
            title: 'Actualizado correctamente',
            description: 'El cupón ha sido actualizado correctamente.'
        })
    } catch (error: unknown) {
        errorFormularioEditar.value = getApiErrorMessage(error, 'No se pudo actualizar el cupón.')
    } finally {
        guardandoCuponEditado.value = false
    }
}

const cuponBorrar = ref<Cupon | null>(null)
const mostrarConfirmacionBorrar = ref(false)
const borrandoCupon = ref(false)
const errorBorrar = ref('')

function confirmarBorrarCupon(cupon: Cupon) {
    cuponBorrar.value = cupon
    errorBorrar.value = ''
    mostrarConfirmacionBorrar.value = true
}

function cerrarConfirmacionBorrar() {
    mostrarConfirmacionBorrar.value = false
    cuponBorrar.value = null
    errorBorrar.value = ''
}

async function borrarCupon() {
    if (!cuponBorrar.value) return

    borrandoCupon.value = true
    try {
        await $fetch(`/api/cupones/${cuponBorrar.value.cod_cupon}`, {
            method: 'DELETE'
        })
        cerrarConfirmacionBorrar()
        await refresh()
        useToast().add({
            duration: 3000,
            title: 'Eliminado correctamente',
            description: 'El cupón ha sido eliminado correctamente.'
        })
    } catch (error: unknown) {
        errorBorrar.value = getApiErrorMessage(error, 'No se pudo eliminar el cupón.')
    } finally {
        borrandoCupon.value = false
    }
}

const cambiandoEstado = ref<number | null>(null)

async function cambiarEstadoCupon(cupon: Cupon, activo: boolean) {
    cambiandoEstado.value = cupon.cod_cupon
    try {
        await $fetch(`/api/cupones/${cupon.cod_cupon}/activo`, {
            method: 'PATCH',
            body: { activo }
        })
        await refresh()
        useToast().add({
            duration: 3000,
            title: activo ? 'Cupón activado' : 'Cupón desactivado',
            description: `El cupón ${cupon.codigo} se ${activo ? 'activó' : 'desactivó'}.`
        })
    } catch (error: unknown) {
        useToast().add({
            duration: 3000,
            color: 'error',
            title: 'No se pudo cambiar el estado',
            description: getApiErrorMessage(error, 'Ocurrió un error al actualizar el estado.')
        })
    } finally {
        cambiandoEstado.value = null
    }
}

const columns: TableColumn<Cupon>[] = [
    { accessorKey: 'cod_cupon', header: 'Código interno', meta: { class: { th: 'text-center', td: 'text-center' } } },
    { accessorKey: 'codigo', header: 'Cupón', meta: { class: { th: 'text-center', td: 'text-center' } } },
    {
        accessorKey: 'porcentaje_descuento',
        header: 'Descuento',
        meta: { class: { th: 'text-center', td: 'text-center' } },
        cell: ({ row }) => `${row.original.porcentaje_descuento}%`
    },
    {
        accessorKey: 'fecha_limite',
        header: 'Fecha límite',
        meta: { class: { th: 'text-center', td: 'text-center' } },
        cell: ({ row }) => formatearFechaLimite(row.original.fecha_limite)
    },
    { id: 'editar', header: 'Editar', meta: { class: { th: 'text-center', td: 'text-center' } } },
    { id: 'eliminar', header: 'Eliminar', meta: { class: { th: 'text-center', td: 'text-center' } } },
    { id: 'activo', header: 'Estado', meta: { class: { th: 'text-center', td: 'text-center' } } }
]

function formatearFechaLimite(fecha: string): string {
    const [anio, mes, dia] = fecha.slice(0, 10).split('-')
    return `${dia}-${mes}-${anio}`
}

function limpiarBusqueda() {
    busqueda.value = ''
    paginaActual.value = 1
}
</script>

<template>
    <div class="space-y-8">
        <section class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
                <h1 class="text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">CUPONES</h1>
                <p class="mt-3 max-w-2xl text-base leading-7 text-texto/70">Gestor de cupones de descuento.</p>
            </div>
            <UButton
                class="bg-boton px-4 py-2 font-bold text-texto transition-colors hover:bg-boton-hover"
                @click="mostrarFormularioAgregar = true"
            >
                Agregar cupón
            </UButton>
        </section>

        <UInput
            v-model="busqueda"
            icon="i-lucide-search"
            class="w-full sm:max-w-md"
            placeholder="Buscar por código..."
            :ui="{ base: colorFondoCamposFormulario + ' focus-visible:ring-boton' }"
        />

        <UAlert
            v-if="errorCupones"
            color="error"
            variant="subtle"
            title="No se pudieron cargar los cupones"
            description="Revise que el servidor y la base de datos estén disponibles e intente recargar la página."
        />
        <p v-else-if="cargandoCupones" class="text-center text-texto/70">Cargando cupones...</p>
        <div
            v-else-if="cupones.length === 0"
            class="space-y-4 rounded-2xl border border-fondo-login bg-fondo-card p-10 text-center"
        >
            <p class="text-lg font-semibold text-texto">No hay cupones que coincidan con tu búsqueda.</p>
            <UButton
                v-if="busqueda"
                class="bg-boton px-4 py-2 font-bold text-texto hover:bg-boton-hover"
                @click="limpiarBusqueda"
            >
                Limpiar búsqueda
            </UButton>
        </div>
        <section v-else>
            <UTable
                :data="cupones"
                :columns="columns"
                class="rounded-2xl border border-fondo-login bg-fondo-card"
                :ui="{
                    th: 'px-2 py-3 text-xs font-bold text-texto',
                    td: 'px-2 py-3 text-sm text-texto'
                }"
            >
                <template #editar-cell="{ row }">
                    <UButton
                        icon="i-lucide-pencil"
                        size="md"
                        color="neutral"
                        variant="solid"
                        class="bg-boton text-texto hover:bg-boton-hover"
                        :aria-label="`Editar cupón ${row.original.codigo}`"
                        @click="abrirFormularioEditar(row.original)"
                    />
                </template>
                <template #eliminar-cell="{ row }">
                    <UButton
                        icon="i-lucide-trash-2"
                        size="md"
                        color="neutral"
                        variant="solid"
                        class="bg-boton-eliminar text-white hover:bg-boton-eliminar-hover"
                        :aria-label="`Eliminar cupón ${row.original.codigo}`"
                        @click="confirmarBorrarCupon(row.original)"
                    />
                </template>
                <template #activo-cell="{ row }">
                    <USwitch
                        :model-value="row.original.activo"
                        :loading="cambiandoEstado === row.original.cod_cupon"
                        :disabled="cambiandoEstado === row.original.cod_cupon"
                        color="primary"
                        :aria-label="`Estado del cupón ${row.original.codigo}`"
                        @update:model-value="(valor) => cambiarEstadoCupon(row.original, valor)"
                    />
                </template>
            </UTable>
        </section>

        <div v-if="cupones.length > 0" class="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p class="text-sm text-texto/70">
                Mostrando {{ (paginaActual - 1) * cuponesPorPagina + 1 }}–{{ (paginaActual - 1) * cuponesPorPagina + cupones.length }}
                de {{ totalCupones }} cupones
            </p>
            <div class="flex items-center gap-3">
                <UButton
                    :disabled="paginaActual <= 1 || cargandoCupones"
                    class="bg-boton px-4 py-2 font-bold text-texto hover:bg-boton-hover disabled:opacity-50"
                    @click="paginaActual--"
                >
                    Anterior
                </UButton>
                <span class="text-sm text-texto">Página {{ paginaActual }} de {{ totalPaginas }}</span>
                <UButton
                    :disabled="paginaActual >= totalPaginas || cargandoCupones"
                    class="bg-boton px-4 py-2 font-bold text-texto hover:bg-boton-hover disabled:opacity-50"
                    @click="paginaActual++"
                >
                    Siguiente
                </UButton>
            </div>
        </div>

        <Popups v-model:open="mostrarFormularioAgregar" title="Agregar cupón">
            <UForm
                class="space-y-4"
                :state="formularioNuevoCupon"
                :schema="validarCupon"
                @submit.prevent="guardarCupon"
            >
                <UFormField label="Código" name="codigo" :ui="{ label: colorTextoFormulario }">
                    <UInput
                        v-model="formularioNuevoCupon.codigo"
                        class="w-full"
                        placeholder="Ej: DESCUENTO10"
                        maxlength="20"
                        :ui="{ base: colorFondoCamposFormulario }"
                    />
                </UFormField>
                <UFormField label="Porcentaje de descuento" name="porcentaje_descuento" :ui="{ label: colorTextoFormulario }">
                    <UInput
                        v-model="formularioNuevoCupon.porcentaje_descuento"
                        type="number"
                        min="1"
                        max="100"
                        step="1"
                        class="w-full"
                        placeholder="Ej: 10"
                        :ui="{ base: colorFondoCamposFormulario }"
                    />
                </UFormField>
                <UFormField label="Fecha límite" name="fecha_limite" :ui="{ label: colorTextoFormulario }">
                    <UInput
                        v-model="formularioNuevoCupon.fecha_limite"
                        type="date"
                        :min="fechaActualChile()"
                        required
                        class="w-full"
                        :ui="{ base: colorFondoCamposFormulario }"
                    />
                </UFormField>
                <UAlert v-if="errorFormularioAgregar" color="error" variant="subtle" title="No se pudo guardar" :description="errorFormularioAgregar" />
                <div class="flex items-center justify-between gap-4 p-2">
                    <UButton
                        type="button"
                        class="rounded-md bg-boton px-4 py-2 font-bold text-texto hover:bg-boton-hover"
                        @click="cerrarFormularioAgregar"
                    >
                        Cancelar
                    </UButton>
                    <UButton
                        type="submit"
                        :loading="guardandoNuevoCupon"
                        class="rounded-md bg-boton px-4 py-2 font-bold text-texto hover:bg-boton-hover"
                    >
                        Agregar cupón
                    </UButton>
                </div>
            </UForm>
        </Popups>

        <Popups v-model:open="mostrarFormularioEditar" title="Editar cupón">
            <UForm
                class="space-y-4"
                :state="formularioEditarCupon"
                :schema="validarCupon"
                @submit.prevent="guardarEdicionCupon"
            >
                <UFormField label="Código" name="codigo" :ui="{ label: colorTextoFormulario }">
                    <UInput
                        v-model="formularioEditarCupon.codigo"
                        class="w-full"
                        maxlength="20"
                        :ui="{ base: colorFondoCamposFormulario }"
                    />
                </UFormField>
                <UFormField label="Porcentaje de descuento" name="porcentaje_descuento" :ui="{ label: colorTextoFormulario }">
                    <UInput
                        v-model="formularioEditarCupon.porcentaje_descuento"
                        type="number"
                        min="1"
                        max="100"
                        step="1"
                        class="w-full"
                        :ui="{ base: colorFondoCamposFormulario }"
                    />
                </UFormField>
                <UFormField label="Fecha límite" name="fecha_limite" :ui="{ label: colorTextoFormulario }">
                    <UInput
                        v-model="formularioEditarCupon.fecha_limite"
                        type="date"
                        :min="fechaActualChile()"
                        required
                        class="w-full"
                        :ui="{ base: colorFondoCamposFormulario }"
                    />
                </UFormField>
                <UAlert v-if="errorFormularioEditar" color="error" variant="subtle" title="No se pudo actualizar" :description="errorFormularioEditar" />
                <div class="flex items-center justify-between gap-4 p-2">
                    <UButton
                        type="button"
                        class="rounded-md bg-boton px-4 py-2 font-bold text-texto hover:bg-boton-hover"
                        @click="cerrarFormularioEditar"
                    >
                        Cancelar
                    </UButton>
                    <UButton
                        type="submit"
                        :loading="guardandoCuponEditado"
                        class="rounded-md bg-boton px-4 py-2 font-bold text-texto hover:bg-boton-hover"
                    >
                        Guardar cambios
                    </UButton>
                </div>
            </UForm>
        </Popups>

        <Popups
            v-model:open="mostrarConfirmacionBorrar"
            title="Eliminar cupón"
            :description="cuponBorrar ? `¿Está seguro que desea eliminar el cupón ${cuponBorrar.codigo}?` : ''"
        >
            <UAlert v-if="errorBorrar" color="error" variant="subtle" title="No se pudo eliminar" :description="errorBorrar" class="mb-4" />
            <div class="flex items-center justify-between gap-6">
                <UButton
                    type="button"
                    class="w-full justify-center rounded-md bg-boton px-4 py-2 font-bold text-texto hover:bg-boton-hover"
                    @click="cerrarConfirmacionBorrar"
                >
                    Cancelar
                </UButton>
                <UButton
                    type="button"
                    :loading="borrandoCupon"
                    class="w-full justify-center rounded-md bg-boton-eliminar px-4 py-2 font-bold text-white hover:bg-boton-eliminar-hover"
                    @click="borrarCupon"
                >
                    Confirmar
                </UButton>
            </div>
        </Popups>
    </div>
</template>