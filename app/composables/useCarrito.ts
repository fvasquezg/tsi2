import { getApiErrorMessage } from '~/utils/getApiErrorMessage'

export interface ItemCarrito {
    cod_producto: number
    nom_producto: string
    precio_unitario: number
    imagen: string | null
    stock: number
    cantidad: number
}

export function useCarrito() {
    const { user } = useUserSession()
    const items = useState<ItemCarrito[]>('carrito-items', () => [])
    const clienteCargado = useState<number | null>('carrito-cliente-cargado', () => null)
    const clienteCargando = useState<number | null>('carrito-cliente-cargando', () => null)
    const versionCarga = useState('carrito-version-carga', () => 0)
    const cargando = useState('carrito-cargando', () => false)
    const actualizando = useState('carrito-actualizando', () => false)
    const errorCarga = useState<string | null>('carrito-error-carga', () => null)
    const toast = useToast()

    const idCliente = computed(() =>
        user.value?.tipo_usuario === 'cliente' ? user.value.id_cliente ?? null : null
    )
    const listo = computed(() => idCliente.value !== null && clienteCargado.value === idCliente.value)
    const cantidadTotal = computed(() => items.value.reduce((total, item) => total + item.cantidad, 0))
    const subtotal = computed(() => items.value.reduce((total, item) => total + item.precio_unitario * item.cantidad, 0))

    async function cargar() {
        const id = idCliente.value
        if (id === null || clienteCargado.value === id || clienteCargando.value === id) return

        const version = versionCarga.value + 1
        versionCarga.value = version
        clienteCargando.value = id
        cargando.value = true
        errorCarga.value = null

        try {
            const resultado = await $fetch<ItemCarrito[]>('/api/carrito')
            if (idCliente.value === id && versionCarga.value === version) {
                items.value = resultado
                clienteCargado.value = id
            }
        } catch (error) {
            if (versionCarga.value === version) {
                console.error('No se pudo cargar el carrito.', error)
                errorCarga.value = getApiErrorMessage(error, 'No se pudo cargar el carrito.')
                toast.add({ color: 'error', title: 'No se pudo cargar el carrito', description: errorCarga.value })
            }
        } finally {
            if (versionCarga.value === version) {
                clienteCargando.value = null
                cargando.value = false
            }
        }
    }

    if (import.meta.client) {
        watch(idCliente, (id) => {
            if (id !== null && (clienteCargado.value === id || clienteCargando.value === id)) return
            if (id === null && clienteCargado.value === null && clienteCargando.value === null) return

            items.value = []
            clienteCargado.value = null
            errorCarga.value = null

            if (id === null) {
                versionCarga.value++
                clienteCargando.value = null
                cargando.value = false
                return
            }

            void cargar()
        }, { immediate: true })
    }

    function exigirCarritoListo(): number {
        const id = idCliente.value
        if (id === null) {
            throw new Error('Inicia sesión con una cuenta de cliente para usar el carrito.')
        }
        if (!listo.value) {
            throw new Error('El carrito todavía se está cargando. Intenta nuevamente.')
        }
        return id
    }

    function guardarItem(id: number, item: ItemCarrito) {
        if (idCliente.value !== id) return
        const indice = items.value.findIndex(actual => actual.cod_producto === item.cod_producto)
        if (indice < 0) {
            items.value.push(item)
        } else {
            items.value.splice(indice, 1, item)
        }
    }

    async function conActualizacion<T>(accion: () => Promise<T>): Promise<T> {
        if (actualizando.value) {
            throw new Error('Espera a que termine la actualización del carrito.')
        }
        actualizando.value = true
        try {
            return await accion()
        } finally {
            actualizando.value = false
        }
    }

    async function agregar(codProducto: number) {
        const id = exigirCarritoListo()
        return conActualizacion(async () => {
            const item = await $fetch<ItemCarrito>('/api/carrito', {
                method: 'POST',
                body: { cod_producto: codProducto }
            })
            guardarItem(id, item)
        })
    }

    async function cambiarCantidad(codProducto: number, cantidad: number) {
        const id = exigirCarritoListo()
        return conActualizacion(async () => {
            const item = await $fetch<ItemCarrito>(`/api/carrito/${codProducto}`, {
                method: 'PUT',
                body: { cantidad }
            })
            guardarItem(id, item)
        })
    }

    async function quitar(codProducto: number) {
        const id = exigirCarritoListo()
        return conActualizacion(async () => {
            await $fetch(`/api/carrito/${codProducto}`, { method: 'DELETE' })
            if (idCliente.value === id) {
                items.value = items.value.filter(item => item.cod_producto !== codProducto)
            }
        })
    }

    async function vaciar() {
        const id = exigirCarritoListo()
        return conActualizacion(async () => {
            await $fetch('/api/carrito', { method: 'DELETE' })
            if (idCliente.value === id) items.value = []
        })
    }

    function limpiarDespuesDeCompra() {
        const id = idCliente.value
        if (id === null) return
        items.value = []
        clienteCargado.value = id
        errorCarga.value = null
    }

    return {
        items,
        cantidadTotal,
        subtotal,
        cargando,
        listo,
        actualizando,
        errorCarga,
        cargar,
        agregar,
        cambiarCantidad,
        quitar,
        vaciar,
        limpiarDespuesDeCompra
    }
}
