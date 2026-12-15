import { can } from './rbac'

const PRESUPUESTO = /\bPRE-\d{1,6}\b/
const SOLICITUD_COMPRA = /\bSC-\d{1,6}\b/
const OBRA = /\bOB-\d{1,6}\b/

/**
 * A dónde lleva un aviso de la campanita: la pantalla exacta de la operación que lo originó (el presupuesto por aprobar, la solicitud de compra,
 * la obra), según lo que el rol puede abrir. `null` si el aviso no apunta a nada o el rol no tiene acceso: el aviso se muestra sin enlace.
 * Los mensajes los arma el servidor (erp/flujo.py, erp/compras.py, erp/aprobacion_obras.py) siempre con el código del registro.
 * @param {{mensaje:string, tipo:string}} aviso
 * @param {string} rol
 * @returns {string|null}
 */
export function destinoAviso(aviso, rol) {
  const mensaje = aviso?.mensaje ?? ''

  const presupuesto = PRESUPUESTO.exec(mensaje)?.[0]
  if (presupuesto) return can(rol, 'presupuestos.ver') ? `/erp/presupuestos/${presupuesto}` : null

  const solicitud = SOLICITUD_COMPRA.exec(mensaje)?.[0]
  if (solicitud) {
    // Finanzas la resuelve en Aprobación de Compras; Bodega (quien la pidió) sigue su estado en su pestaña de solicitudes.
    if (can(rol, 'compras.aprobar')) return `/erp/aprobacion-compras?solicitud=${solicitud}`
    if (can(rol, 'bodega.ver')) return `/erp/bodega?tab=compra&solicitud=${solicitud}`
    return null
  }

  const obra = OBRA.exec(mensaje)?.[0]
  if (obra) {
    if (!can(rol, 'obras.ver')) return null
    // «Lista para facturar» baja directo a la tarjeta de facturación, solo para quien puede emitir.
    return aviso.tipo === 'FACTURACION_LISTA' && can(rol, 'facturacion.emitir') ? `/erp/obras/${obra}?facturar=1` : `/erp/obras/${obra}`
  }

  return null
}
