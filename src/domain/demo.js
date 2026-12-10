/**
 * Demo pública (/demo): datos de ejemplo y cálculos puros. No hay servidor ni sesión detrás: todo vive en el estado de la página
 * y se pierde al recargar. Los cálculos reutilizan las mismas reglas del sistema real (rentabilidad, Cardex, conciliación).
 */
import { calcularStock } from './cardex.js'

/** Las tres vistas que se pueden probar. */
export const VISTAS_DEMO = [
  { id: 'gerencia', label: 'Gerencia / Finanzas', corto: 'Gerencia' },
  { id: 'bodega', label: 'Bodega', corto: 'Bodega' },
  { id: 'tecnico', label: 'Técnico en Terreno', corto: 'Técnico' },
]

export const CLIENTES_DEMO = {
  'CLI-001': 'Frutícola Valle del Ñuble',
  'CLI-002': 'Lácteos San Carlos',
  'CLI-003': 'Agroexportadora Diguillín',
  'CLI-004': 'Frigorífico Itata',
}

/** Presupuestos del trimestre: alimentan el margen ponderado del panel de Gerencia. */
export const PRESUPUESTOS_DEMO = [
  { id: 'PRE-0031', titulo: 'Mantención preventiva cámaras de frío', cliente_id: 'CLI-001', estado: 'APROBADO', venta_neto: 8_450_000, costo: 5_830_000 },
  { id: 'PRE-0032', titulo: 'Reemplazo de compresor túnel de congelado', cliente_id: 'CLI-004', estado: 'APROBADO', venta_neto: 14_900_000, costo: 11_320_000 },
  { id: 'PRE-0033', titulo: 'Instalación de evaporadores sala de proceso', cliente_id: 'CLI-002', estado: 'APROBADO', venta_neto: 22_300_000, costo: 16_280_000 },
  { id: 'PRE-0034', titulo: 'Recarga de refrigerante y detección de fugas', cliente_id: 'CLI-003', estado: 'ENVIADO', venta_neto: 3_150_000, costo: 2_710_000 },
]

/**
 * Margen ponderado por monto: Σ(venta − costo) / Σ venta. Una obra grande pesa más que una chica.
 * @param {Array<{venta_neto:number, costo:number}>} presupuestos
 */
export function margenPonderado(presupuestos) {
  const venta = presupuestos.reduce((a, p) => a + p.venta_neto, 0)
  const costo = presupuestos.reduce((a, p) => a + p.costo, 0)
  return venta > 0 ? Math.round(((venta - costo) / venta) * 1000) / 10 : 0
}

/** Presupuesto que se ajusta en el simulador de rentabilidad. */
export const SIMULACION_DEMO = {
  titulo: 'Mantención cámara de frío N° 3 · Frutícola Valle del Ñuble',
  materiales: [
    { descripcion: 'Gas refrigerante R-404A (cilindro 10,9 kg)', cantidad: 2, costo_unitario: 189_000 },
    { descripcion: 'Válvula de expansión termostática', cantidad: 1, costo_unitario: 142_000 },
    { descripcion: 'Filtro deshidratador 3/8"', cantidad: 4, costo_unitario: 18_500 },
  ],
  mano_obra: [{ descripcion: 'Técnicos frigoristas (2 × 16 h)', horas: 32, costo_hora_hombre: 11_500 }],
  adicionales: [{ descripcion: 'Traslado y viáticos', monto: 85_000 }],
  precio_inicial: 1_420_000,
  precio_min: 800_000,
  precio_max: 1_800_000,
}

/** Conciliación a tres vías de una factura de proveedor: orden de compra ↔ recepción en bodega ↔ factura. */
export const CONCILIACION_DEMO = {
  factura: 'Factura N° 48.512 · Refrigeración Andina Ltda.',
  orden: 'OC-0118',
  recepcion: 'Guía de despacho N° 7.204',
  lineas: [
    { articulo: 'Compresor scroll 9 HP', pedido: 2, recibido: 2, facturado: 2, precio_orden: 1_280_000, precio_factura: 1_280_000 },
    { articulo: 'Gas refrigerante R-404A (10,9 kg)', pedido: 20, recibido: 16, facturado: 20, precio_orden: 189_000, precio_factura: 189_000 },
    { articulo: 'Aceite POE 1 L', pedido: 12, recibido: 12, facturado: 12, precio_orden: 14_200, precio_factura: 16_900 },
  ],
}

/**
 * Discrepancias de la conciliación con el formato del sistema (`describirDiscrepancia`).
 * Se cobra solo lo pedido y recibido al precio de la orden: lo demás queda retenido.
 */
export function discrepanciasDemo(lineas) {
  return lineas.flatMap((l) => {
    const r = []
    const faltante = l.facturado - Math.min(l.pedido, l.recibido)
    if (faltante > 0) r.push({ articulo: l.articulo, tipo: 'FALTANTE_DE_ENTREGA', cantidad: faltante, monto_neto: faltante * l.precio_factura })
    if (l.precio_factura > l.precio_orden) {
      const cantidad = Math.min(l.facturado, l.recibido)
      r.push({ articulo: l.articulo, tipo: 'PRECIO_MAYOR', cantidad, monto_neto: cantidad * (l.precio_factura - l.precio_orden), precio_factura: l.precio_factura, precio_orden: l.precio_orden })
    }
    return r
  })
}

export const ARTICULOS_DEMO = [
  { id: 'ART-004', sku: 'REF-404', nombre: 'Gas refrigerante R-404A 10,9 kg', unidad: 'cil', stock_minimo: 6 },
  { id: 'ART-011', sku: 'CMP-9HP', nombre: 'Compresor scroll 9 HP', unidad: 'un', stock_minimo: 2 },
  { id: 'ART-017', sku: 'CU-38', nombre: 'Cañería de cobre 3/8" (rollo 15 m)', unidad: 'rollo', stock_minimo: 5 },
]

export const OBRAS_DEMO = {
  'OB-0041': 'Cámara N° 3 · Frutícola Valle del Ñuble',
  'OB-0042': 'Túnel de congelado · Frigorífico Itata',
}

const mov = (n, tipo, fecha, articulo_id, cantidad, costo_unitario, signo, obra_id, referencia) => ({
  id: `MOV-${String(n).padStart(6, '0')}`, tipo, fecha, articulo_id, cantidad, costo_unitario, signo, obra_id,
  usuario_id: 'Jefe de Bodega', referencia, reversa_de: null, salida_origen_id: null,
})

/** Libro del Cardex de partida (orden cronológico). */
export const CARDEX_DEMO = [
  mov(1, 'ENTRADA_COMPRA', '2026-11-03T09:10:00', 'ART-004', 12, 189_000, 1, null, 'Factura 48.390 · Refrigeración Andina'),
  mov(2, 'ENTRADA_COMPRA', '2026-11-03T09:25:00', 'ART-011', 4, 1_280_000, 1, null, 'Factura 48.390 · Refrigeración Andina'),
  mov(3, 'ENTRADA_RECEPCION', '2026-11-05T11:40:00', 'ART-017', 10, 64_000, 1, null, 'Guía de despacho 7.118'),
  mov(4, 'SALIDA_OBRA', '2026-11-12T08:05:00', 'ART-004', 4, 189_000, -1, 'OB-0041', 'Retiro para mantención cámara N° 3'),
  mov(5, 'SALIDA_OBRA', '2026-11-14T07:50:00', 'ART-011', 1, 1_280_000, -1, 'OB-0042', 'Reemplazo compresor túnel'),
  mov(6, 'SALIDA_OBRA', '2026-11-18T08:30:00', 'ART-017', 6, 64_000, -1, 'OB-0042', 'Tendido línea de succión'),
]

/** Stock de cada artículo calculado desde el libro (nunca se guarda aparte). */
export const stockDemo = (movs) => Object.fromEntries(ARTICULOS_DEMO.map((a) => [a.id, calcularStock(movs, a.id)]))

/** Chequeos rápidos de la hoja de servicio móvil. */
export const CHECKS_HOJA_DEMO = [
  { id: 'presion', label: 'Presiones de trabajo normales' },
  { id: 'fugas', label: 'Sin fugas de refrigerante' },
  { id: 'temperatura', label: 'Cámara en temperatura (−18 °C)' },
  { id: 'limpieza', label: 'Serpentines limpios' },
]

/**
 * Hoja de servicio rápida: válida con obra, horas entre 0,5 y 16 y al menos un chequeo.
 * @returns {string|null} el problema, o null si está lista para guardarse
 */
export function validarHojaDemo({ obra_id, horas, checks }) {
  if (!obra_id) return 'Elige la obra.'
  if (!(horas >= 0.5 && horas <= 16)) return 'Indica las horas trabajadas (entre 0,5 y 16).'
  if (!checks.length) return 'Marca al menos un chequeo.'
  return null
}
