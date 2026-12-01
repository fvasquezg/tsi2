//Este archivo indica a la app de que tipo es el objeto que viene dentro de la sesion
import type { Empleado } from './empleado'

declare module "#auth-utils" {
    interface User extends Omit<Empleado, 'id_empleado' | 'tipo_cuenta'> {
        id_empleado?: number
        id_cliente?: number
        tipo_cuenta?: number
        tipo_usuario: 'empleado' | 'cliente'
    }
}