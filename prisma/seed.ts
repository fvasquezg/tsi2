// IMPORTANTE: esta línea debe apuntar a TU cliente personalizado (ver nota abajo)
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '../generated/prisma/client'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'

// El seed corre FUERA de Nuxt, por eso no puede usar el `prisma` que Nuxt importa
// automáticamente desde server/utils. Hay que crear el cliente aquí mismo,
// con el mismo adaptador que usa tu proyecto.
const url = new URL(process.env.DATABASE_URL!)
const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
    connectionLimit: 5,
})

const prisma = new PrismaClient({ adapter })

function normalizarNombre(nombre: string): string {
    return nombre
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('es-CL')
}

async function main() {
    const nombresCategorias = [
        'Perros',
        'Gatos',
        'Alimento seco',
        'Alimento húmedo',
        'Snacks',
    ]
    const nombresMarcas = ['Alaska', 'Atacama', 'Master Cat', 'Pro Plan', 'Royal Canin']

    for (const nom_categoria of nombresCategorias) {
        await prisma.categoria.upsert({
            where: { nom_categoria },
            update: {},
            create: { nom_categoria },
        })
    }

    for (const nom_marca of nombresMarcas) {
        await prisma.marca.upsert({
            where: { nom_marca },
            update: {},
            create: { nom_marca },
        })
    }

    const categorias = await prisma.categoria.findMany({
        where: { nom_categoria: { in: nombresCategorias } },
        select: { cod_categoria: true, nom_categoria: true },
    })
    const marcas = await prisma.marca.findMany({
        where: { nom_marca: { in: nombresMarcas } },
        select: { cod_marca: true, nom_marca: true },
    })
    const categoriaPorNombre = new Map(categorias.map(c => [normalizarNombre(c.nom_categoria), c.cod_categoria]))
    const marcaPorNombre = new Map(marcas.map(m => [normalizarNombre(m.nom_marca), m.cod_marca]))

    const productos = [
        { nom_producto: 'Master Cat Adulto Salmón 3 kg', desc_producto: 'Alimento seco de salmón para gatos adultos.', precio_unitario: 16990, marca: 'Master Cat', categorias: ['Gatos', 'Alimento seco'] },
        { nom_producto: 'Master Cat Adulto Pollo 3 kg', desc_producto: 'Alimento seco de pollo para gatos adultos.', precio_unitario: 15990, marca: 'Master Cat', categorias: ['Gatos', 'Alimento seco'] },
        { nom_producto: 'Master Cat Gatito Pollo 1,5 kg', desc_producto: 'Alimento seco de pollo para gatitos.', precio_unitario: 9990, marca: 'Master Cat', categorias: ['Gatos', 'Alimento seco'] },
        { nom_producto: 'Pro Plan Sterilized Salmón 1,5 kg', desc_producto: 'Alimento seco para gatos adultos esterilizados.', precio_unitario: 18990, marca: 'Pro Plan', categorias: ['Gatos', 'Alimento seco'] },
        { nom_producto: 'Royal Canin Indoor Adulto 2 kg', desc_producto: 'Alimento seco para gatos adultos de interior.', precio_unitario: 26990, marca: 'Royal Canin', categorias: ['Gatos', 'Alimento seco'] },
        { nom_producto: 'Atacama Húmedo Atún 85 g', desc_producto: 'Alimento húmedo de atún para gatos.', precio_unitario: 1290, marca: 'Atacama', categorias: ['Gatos', 'Alimento húmedo'] },
        { nom_producto: 'Atacama Húmedo Pollo 85 g', desc_producto: 'Alimento húmedo de pollo para gatos.', precio_unitario: 1290, marca: 'Atacama', categorias: ['Gatos', 'Alimento húmedo'] },
        { nom_producto: 'Alaska Snack Gato Pollo 50 g', desc_producto: 'Snack de pollo para gatos.', precio_unitario: 3990, marca: 'Alaska', categorias: ['Gatos', 'Snacks'] },
        { nom_producto: 'Master Cat Urinary Adulto 1,5 kg', desc_producto: 'Alimento seco para gatos adultos.', precio_unitario: 12990, marca: 'Master Cat', categorias: ['Gatos', 'Alimento seco'] },
        { nom_producto: 'Pro Plan Kitten Pollo 1,5 kg', desc_producto: 'Alimento seco de pollo para gatitos.', precio_unitario: 17990, marca: 'Pro Plan', categorias: ['Gatos', 'Alimento seco'] },
        { nom_producto: 'Pro Plan Puppy Pollo 3 kg', desc_producto: 'Alimento seco de pollo para cachorros.', precio_unitario: 21990, marca: 'Pro Plan', categorias: ['Perros', 'Alimento seco'] },
        { nom_producto: 'Royal Canin Mini Adulto 2 kg', desc_producto: 'Alimento seco para perros adultos de raza pequeña.', precio_unitario: 24990, marca: 'Royal Canin', categorias: ['Perros', 'Alimento seco'] },
        { nom_producto: 'Alaska Adulto Carne 10 kg', desc_producto: 'Alimento seco de carne para perros adultos.', precio_unitario: 27990, marca: 'Alaska', categorias: ['Perros', 'Alimento seco'] },
        { nom_producto: 'Pro Plan Adulto Raza Mediana 3 kg', desc_producto: 'Alimento seco para perros adultos de raza mediana.', precio_unitario: 24990, marca: 'Pro Plan', categorias: ['Perros', 'Alimento seco'] },
        { nom_producto: 'Royal Canin Maxi Puppy 4 kg', desc_producto: 'Alimento seco para cachorros de raza grande.', precio_unitario: 32990, marca: 'Royal Canin', categorias: ['Perros', 'Alimento seco'] },
        { nom_producto: 'Atacama Húmedo Perro Pollo 100 g', desc_producto: 'Alimento húmedo de pollo para perros.', precio_unitario: 1590, marca: 'Atacama', categorias: ['Perros', 'Alimento húmedo'] },
        { nom_producto: 'Atacama Húmedo Perro Carne 100 g', desc_producto: 'Alimento húmedo de carne para perros.', precio_unitario: 1590, marca: 'Atacama', categorias: ['Perros', 'Alimento húmedo'] },
        { nom_producto: 'Alaska Snack Dental Perro 500 g', desc_producto: 'Snack dental para perros.', precio_unitario: 6990, marca: 'Alaska', categorias: ['Perros', 'Snacks'] },
        { nom_producto: 'Pro Plan Sensitive Skin Salmón 3 kg', desc_producto: 'Alimento seco de salmón para perros adultos.', precio_unitario: 32990, marca: 'Pro Plan', categorias: ['Perros', 'Alimento seco'] },
        { nom_producto: 'Royal Canin Mini Puppy 2 kg', desc_producto: 'Alimento seco para cachorros de raza pequeña.', precio_unitario: 26990, marca: 'Royal Canin', categorias: ['Perros', 'Alimento seco'] },
    ]

    for (const p of productos) {
        const cod_marca = marcaPorNombre.get(normalizarNombre(p.marca))
        if (cod_marca === undefined) {
            throw new Error(`No se encontró la marca ${p.marca}`)
        }

        const producto = await prisma.producto.upsert({
            where: { nom_producto: p.nom_producto },
            update: {
                desc_producto: p.desc_producto,
                stock_critico: 5,
                precio_unitario: p.precio_unitario,
                cod_marca,
                imagen: '/img/default.jpg',
            },
            create: {
                nom_producto: p.nom_producto,
                desc_producto: p.desc_producto,
                stock: 20,
                stock_critico: 5,
                precio_unitario: p.precio_unitario,
                cod_marca,
                activo: true,
                imagen: '/img/default.jpg',
            },
        })

        for (const nom_categoria of p.categorias) {
            const cod_categoria = categoriaPorNombre.get(normalizarNombre(nom_categoria))
            if (cod_categoria === undefined) {
                throw new Error(`No se encontró la categoría ${nom_categoria}`)
            }

            await prisma.categoriaProducto.upsert({
                where: {
                    cod_producto_cod_categoria: {
                        cod_producto: producto.cod_producto,
                        cod_categoria,
                    },
                },
                update: {},
                create: {
                    cod_producto: producto.cod_producto,
                    cod_categoria,
                },
            })
        }
    }

    const comunas = [
        { nom_comuna: 'El Tabo', dia_desde: null, dia_hasta: null },
        { nom_comuna: 'Cartagena', dia_desde: null, dia_hasta: null },
        { nom_comuna: 'San Antonio', dia_desde: null, dia_hasta: null },
        { nom_comuna: 'Santo Domingo', dia_desde: 2, dia_hasta: 4 },
    ]

    for (const comuna of comunas) {
        await prisma.comunasHabilitadas.upsert({
            where: { nom_comuna: comuna.nom_comuna },
            update: {
                costo_envio: 4000,
                dia_desde: comuna.dia_desde,
                dia_hasta: comuna.dia_hasta,
                activa: true,
            },
            create: {
                ...comuna,
                costo_envio: 4000,
                activa: true,
            },
        })
    }

    const cuentas = [
        {
            correo: 'admin@petfood.cl',
            nombres: 'Víctor Alfonso',
            ap_paterno: 'Maulen',
            ap_materno: 'Pávez',
            tipo_cuenta: 1,
        },
        {
            correo: 'vendedor@petfood.cl',
            nombres: 'Camila Andrea',
            ap_paterno: 'Rojas',
            ap_materno: 'Soto',
            tipo_cuenta: 0,
        },
        {
            correo: 'bodega@petfood.cl',
            nombres: 'Diego Ignacio',
            ap_paterno: 'Fuentes',
            ap_materno: 'Lagos',
            tipo_cuenta: 0,
        },
    ]
    const hashContrasena = await bcrypt.hash('Petfood123', 12)

    for (const cuenta of cuentas) {
        await prisma.empleado.upsert({
            where: { correo: cuenta.correo },
            update: {
                nombres: cuenta.nombres,
                ap_paterno: cuenta.ap_paterno,
                ap_materno: cuenta.ap_materno,
                contrasena: hashContrasena,
                tipo_cuenta: cuenta.tipo_cuenta,
            },
            create: {
                ...cuenta,
                contrasena: hashContrasena,
            },
        })
    }

    const comunasGuardadas = await prisma.comunasHabilitadas.findMany({
        where: { nom_comuna: { in: comunas.map(c => c.nom_comuna) } },
        select: { cod_comuna: true, nom_comuna: true },
    })
    const comunaPorNombre = new Map(comunasGuardadas.map(c => [normalizarNombre(c.nom_comuna), c.cod_comuna]))
    const clientes = [
        { correo: 'cliente.eltabo@petfood.cl', comuna: 'El Tabo', ap_paterno: 'El Tabo' },
        { correo: 'cliente.cartagena@petfood.cl', comuna: 'Cartagena', ap_paterno: 'Cartagena' },
        { correo: 'cliente.sanantonio@petfood.cl', comuna: 'San Antonio', ap_paterno: 'San Antonio' },
        { correo: 'cliente.santodomingo@petfood.cl', comuna: 'Santo Domingo', ap_paterno: 'Santo Domingo' },
    ]

    for (const cliente of clientes) {
        const cod_comuna = comunaPorNombre.get(normalizarNombre(cliente.comuna))
        if (cod_comuna === undefined) {
            throw new Error(`No se encontró la comuna ${cliente.comuna}`)
        }

        await prisma.cliente.upsert({
            where: { correo: cliente.correo },
            update: {
                nombres: 'Cliente de prueba',
                ap_paterno: cliente.ap_paterno,
                ap_materno: 'Demo',
                direccion: 'Dirección de prueba 123',
                cod_comuna,
                fono: '+56911111111',
                contrasena: hashContrasena,
                activa: true,
            },
            create: {
                correo: cliente.correo,
                nombres: 'Cliente de prueba',
                ap_paterno: cliente.ap_paterno,
                ap_materno: 'Demo',
                direccion: 'Dirección de prueba 123',
                cod_comuna,
                fono: '+56911111111',
                contrasena: hashContrasena,
                activa: true,
            },
        })
    }

    await prisma.cupon.upsert({
        where: { codigo: 'BIENVENIDA10' },
        update: {
            porcentaje_descuento: 10,
            activo: true,
            fecha_limite: new Date('2027-12-31T00:00:00.000Z'),
        },
        create: {
            codigo: 'BIENVENIDA10',
            porcentaje_descuento: 10,
            activo: true,
            fecha_limite: new Date('2027-12-31T00:00:00.000Z'),
        },
    })

    console.log('Datos de ejemplo creados o actualizados correctamente')
}

main()
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })