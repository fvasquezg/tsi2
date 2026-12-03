import { randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const MAX_BYTES_IMAGEN = 5 * 1024 * 1024

export type ImagenCatalogo = {
    rutaPublica: string
    rutaDisco: string
}

export async function guardarImagenCatalogo(
    archivoBase64: string | null | undefined,
    tipo: 'productos' | 'marcas'
): Promise<ImagenCatalogo | null> {
    if (!archivoBase64) {
        return null
    }

    const coincidencia = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(archivoBase64)
    const formato = coincidencia?.[1]
    const base64 = coincidencia?.[2]
    if (!formato || !base64 || base64.length % 4 !== 0) {
        throw createError({ statusCode: 400, message: 'La imagen debe ser JPEG, PNG o WebP válida.' })
    }

    const contenido = Buffer.from(base64, 'base64')
    if (
        contenido.length === 0
        || contenido.length > MAX_BYTES_IMAGEN
        || contenido.toString('base64') !== base64
    ) {
        throw createError({ statusCode: 400, message: 'La imagen supera el tamaño permitido o no es válida.' })
    }

    const firmasValidas: Record<string, boolean> = {
        jpeg: contenido[0] === 0xff && contenido[1] === 0xd8 && contenido[2] === 0xff,
        png: contenido.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
        webp: contenido.toString('ascii', 0, 4) === 'RIFF'
            && contenido.toString('ascii', 8, 12) === 'WEBP'
    }
    const extension = { jpeg: 'jpg', png: 'png', webp: 'webp' }[formato]
    if (!extension || !firmasValidas[formato]) {
        throw createError({ statusCode: 400, message: 'El contenido de la imagen no coincide con su formato.' })
    }

    const directorio = resolve(process.cwd(), 'public', 'img', tipo)
    await mkdir(directorio, { recursive: true })
    const nombre = `${randomUUID()}.${extension}`
    const rutaDisco = resolve(directorio, nombre)

    try {
        await writeFile(rutaDisco, contenido, { flag: 'wx' })
    } catch (error: unknown) {
        try {
            await rm(rutaDisco, { force: true })
        } catch (errorLimpieza: unknown) {
            console.error('No se pudo limpiar una imagen incompleta del catálogo.', errorLimpieza)
        }
        throw error
    }

    return {
        rutaPublica: `/img/${tipo}/${nombre}`,
        rutaDisco
    }
}

export async function descartarImagenCatalogo(imagen: ImagenCatalogo | null): Promise<void> {
    if (!imagen) {
        return
    }
    try {
        await rm(imagen.rutaDisco, { force: true })
    } catch (error: unknown) {
        console.error('No se pudo limpiar una imagen de catálogo tras fallar su registro.', error)
    }
}
