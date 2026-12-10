import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { simularRentabilidad } from '@/domain/rentabilidad'
import { crearReversa, crearReingresoSobrante } from '@/domain/cardex'
import { CARDEX_DEMO, CONCILIACION_DEMO, PRESUPUESTOS_DEMO, SIMULACION_DEMO, discrepanciasDemo, margenPonderado, stockDemo, validarHojaDemo } from '@/domain/demo'
import { PASOS_DEMO } from '@/features/demo/useTourDemo'

const SRC = join(process.cwd(), 'src')
const leer = (p) => readFileSync(join(SRC, p), 'utf8')
const archivosDemo = readdirSync(join(SRC, 'features/demo')).map((n) => `features/demo/${n}`).concat('domain/demo.js')

describe('demo pública /demo: aislada del servidor', () => {
  it('ningún archivo de la demo usa servicios, sesión, la API ni fetch', () => {
    const malos = archivosDemo.filter((p) => /@\/services|@\/stores\/(authStore|serverStore|syncStore)|services\/api|\bfetch\(|axios/.test(leer(p)))
    expect(malos).toEqual([])
  })

  it('/demo está fuera de AppGate y las rutas reales siguen protegidas por rol', () => {
    const router = leer('app/router.jsx')
    expect(router.indexOf("path: '/demo'")).toBeGreaterThan(-1)
    expect(router.indexOf("path: '/demo'")).toBeLessThan(router.indexOf('element: <AppGate />'))
    expect(router).toMatch(/path: '\/erp',\s*element: \(\s*<RoleProtectedRoute allowedRoles=\{ROLES_ERP\}>/)
    expect(router).toMatch(/path: '\/app',\s*element: \(\s*<RoleProtectedRoute allowedRoles=\{\['TECNICO'\]\}>/)
  })
})

describe('demo pública /demo: datos y reglas', () => {
  it('margen ponderado por monto', () => {
    expect(margenPonderado([{ venta_neto: 100, costo: 50 }, { venta_neto: 300, costo: 270 }])).toBe(20)
    expect(margenPonderado(PRESUPUESTOS_DEMO)).toBeGreaterThan(20)
  })

  it('el simulador parte sobre el 20 % y cruza a rojo dentro del rango de la barra', () => {
    const sim = (precio) => simularRentabilidad({ ...SIMULACION_DEMO, precio_venta_neto: precio })
    expect(sim(SIMULACION_DEMO.precio_inicial).bajoMinimo).toBe(false)
    expect(sim(SIMULACION_DEMO.precio_min).bajoMinimo).toBe(true)
  })

  it('la conciliación de ejemplo queda bloqueada: faltante de entrega y precio mayor', () => {
    const d = discrepanciasDemo(CONCILIACION_DEMO.lineas)
    expect(d.map((x) => x.tipo).sort()).toEqual(['FALTANTE_DE_ENTREGA', 'PRECIO_MAYOR'])
    expect(d.reduce((a, x) => a + x.monto_neto, 0)).toBe(4 * 189_000 + 12 * 2_700)
  })

  it('el Cardex de ejemplo admite Reversar y Reingresar con las reglas reales', () => {
    expect(stockDemo(CARDEX_DEMO)).toEqual({ 'ART-004': 8, 'ART-011': 3, 'ART-017': 4 })
    const reversa = crearReversa(CARDEX_DEMO, 'MOV-000004', { usuario_id: 'x', motivo: 'Error de digitación', fecha: '2026-12-01T10:00:00' })
    expect(reversa.ok && reversa.movimiento.id).toBe('MOV-000007')
    expect(crearReingresoSobrante(CARDEX_DEMO, { salida_id: 'MOV-000006', cantidad: 2, usuario_id: 'x', fecha: '2026-12-01T10:00:00' }).ok).toBe(true)
  })

  it('valida la hoja de servicio rápida', () => {
    expect(validarHojaDemo({ obra_id: 'OB-0041', horas: 4, checks: ['fugas'] })).toBeNull()
    expect(validarHojaDemo({ obra_id: 'OB-0041', horas: 0, checks: ['fugas'] })).toMatch(/horas/)
    expect(validarHojaDemo({ obra_id: 'OB-0041', horas: 4, checks: [] })).toMatch(/chequeo/)
  })

  it('el recorrido tiene 5 pasos y cada uno apunta a un elemento marcado en la demo', () => {
    expect(PASOS_DEMO).toHaveLength(5)
    const vistas = archivosDemo.filter((p) => p.endsWith('.jsx')).map(leer).join('\n')
    for (const p of PASOS_DEMO) {
      const nombre = p.elemento[0].match(/data-tour="([^"]+)"/)[1]
      expect(vistas).toMatch(new RegExp(`(data-tour|tour)="${nombre}"`))
    }
  })
})
