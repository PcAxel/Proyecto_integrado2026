import { describe, it, expect } from 'vitest'
import { TOUR_POR_ROL, pasosDelRol, resolverPasos, claveTourVisto, t } from '../tour'
import { ROLES } from '../rbac'

describe('tutorial guiado', () => {
  it('guarda «visto» por rol', () => {
    expect(claveTourVisto('TECNICO')).toBe('tour_visto_TECNICO')
  })

  it('hay guía propia para los cinco perfiles y una general para el resto', () => {
    for (const rol of ['ADMIN_GENERAL', 'ADMINISTRACION', 'SUPERVISOR', 'BODEGA', 'TECNICO']) expect(TOUR_POR_ROL[rol].length).toBeGreaterThan(3)
    expect(pasosDelRol('CONSULTA')).toBe(pasosDelRol('RRHH'))
    expect(Object.keys(TOUR_POR_ROL).every((r) => r in ROLES)).toBe(true)
  })

  it('cada paso con elemento trae candidatos, título y texto; el primero es la bienvenida', () => {
    for (const pasos of [...Object.values(TOUR_POR_ROL), pasosDelRol('CONSULTA')]) {
      expect(pasos[0].elemento).toBeUndefined()
      for (const p of pasos) { expect(p.titulo).toBeTruthy(); expect(p.texto).toBeTruthy(); if (p.elemento) expect(p.elemento.every((s) => s.startsWith('[data-tour='))).toBe(true) }
    }
  })

  it('los pasos de cada perfil cubren lo pedido', () => {
    const titulos = (rol) => pasosDelRol(rol).map((p) => p.titulo).join('|')
    expect(titulos('ADMIN_GENERAL')).toMatch(/Margen ponderado.*pendientes.*Log de Auditoría.*Asistente/s)
    expect(titulos('ADMINISTRACION')).toMatch(/Presupuestos pendientes.*Simulador.*tres vías.*Asistente/s)
    expect(titulos('SUPERVISOR')).toMatch(/Obras activas.*CU30.*Presupuestos.*Auditoría de Terreno/s)
    expect(titulos('BODEGA')).toMatch(/Cardex.*stock mínimo.*Conteo físico.*Escáner QR/s)
    expect(titulos('TECNICO')).toMatch(/conexión.*Marcar entrada.*Hoja de servicio.*Pedir materiales.*Envíos pendientes/s)
  })

  it('resolverPasos usa el primer candidato visible y omite los pasos sin elemento en pantalla', () => {
    const el = { id: 'x' }
    const visible = (s) => (s === t('nav-obras') ? el : null)
    const r = resolverPasos([{ titulo: 'a', texto: 'a' }, { elemento: [t('nada'), t('nav-obras')], titulo: 'b', texto: 'b' }, { elemento: [t('nada')], titulo: 'c', texto: 'c' }], visible)
    expect(r.map((p) => p.titulo)).toEqual(['a', 'b'])
    expect(r[0].elemento).toBeNull()
    expect(r[1].elemento).toBe(el)
  })
})
