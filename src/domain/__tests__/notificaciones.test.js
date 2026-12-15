import { describe, it, expect } from 'vitest'
import { destinoAviso } from '../notificaciones'

const aviso = (mensaje, tipo = 'GENERAL') => ({ mensaje, tipo })

describe('destinoAviso: cada aviso lleva a su operación', () => {
  it('presupuesto enviado a aprobación → editor del presupuesto (Finanzas y Gerencia)', () => {
    const a = aviso('Presupuesto PRE-0012 (Cámara frigorífica) enviado a aprobación. Espera tu revisión.')
    expect(destinoAviso(a, 'ADMINISTRACION')).toBe('/erp/presupuestos/PRE-0012')
    expect(destinoAviso(a, 'ADMIN_GENERAL')).toBe('/erp/presupuestos/PRE-0012')
  })

  it('nueva solicitud de compra → Aprobación de Compras con la solicitud abierta (Finanzas)', () => {
    const a = aviso('Nueva solicitud de compra SC-0007 de Bodega (3 artículos). Revísala en Aprobación de Compras.')
    expect(destinoAviso(a, 'ADMINISTRACION')).toBe('/erp/aprobacion-compras?solicitud=SC-0007')
  })

  it('solicitud aprobada o rechazada → pestaña de compras de Bodega con la solicitud abierta', () => {
    const a = aviso('Tu solicitud de compra SC-0007 fue aprobada: se emitieron las órdenes OC-0003, OC-0004.', 'BODEGA_APROBADA')
    expect(destinoAviso(a, 'BODEGA')).toBe('/erp/bodega?tab=compra&solicitud=SC-0007')
    expect(destinoAviso(aviso('Tu solicitud de compra SC-0008 fue rechazada: sin presupuesto'), 'BODEGA')).toBe('/erp/bodega?tab=compra&solicitud=SC-0008')
  })

  it('obra por aprobar, aprobada o rechazada → detalle de la obra', () => {
    expect(destinoAviso(aviso('Nueva obra OB-0041 (Túnel) creada por Operaciones. Espera tu aprobación.'), 'ADMINISTRACION')).toBe('/erp/obras/OB-0041')
    expect(destinoAviso(aviso('Finanzas aprobó la obra OB-0041 (Túnel). Ya puedes delegarla a terreno.'), 'SUPERVISOR')).toBe('/erp/obras/OB-0041')
  })

  it('lista para facturar → tarjeta de facturación solo si el rol puede emitir', () => {
    const a = aviso('Auditoría de Terreno completada para la Obra Túnel (OB-0041). Lista para facturar.', 'FACTURACION_LISTA')
    expect(destinoAviso(a, 'ADMINISTRACION')).toBe('/erp/obras/OB-0041?facturar=1')
    expect(destinoAviso(a, 'SUPERVISOR')).toBe('/erp/obras/OB-0041')
  })

  it('sin código o sin permiso para abrirlo → sin enlace', () => {
    expect(destinoAviso(aviso('Mantención programada del sistema.'), 'ADMINISTRACION')).toBeNull()
    expect(destinoAviso(aviso('Presupuesto PRE-0012 enviado a aprobación.'), 'BODEGA')).toBeNull()
    expect(destinoAviso(aviso('Nueva obra OB-0041 creada.'), 'COMERCIAL')).toBeNull()
    expect(destinoAviso(null, 'ADMINISTRACION')).toBeNull()
  })
})
