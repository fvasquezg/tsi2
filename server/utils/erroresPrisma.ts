export function esErrorPrisma(error: unknown, codigo: string): boolean {
    return typeof error === 'object'
        && error !== null
        && 'code' in error
        && error.code === codigo
}
