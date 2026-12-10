import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, FlaskConical, HardHat, LogIn, PlayCircle, Warehouse } from 'lucide-react'
import { BrandMark } from '@/components/domain'
import { cn } from '@/components/ui'
import { VISTAS_DEMO } from '@/domain/demo'
import { VistaGerencia } from './VistaGerencia'
import { VistaBodega } from './VistaBodega'
import { VistaTecnico } from './VistaTecnico'
import { useTourDemo } from './useTourDemo'

const ICONO = { gerencia: Briefcase, bodega: Warehouse, tecnico: HardHat }
const VISTA = { gerencia: VistaGerencia, bodega: VistaBodega, tecnico: VistaTecnico }
const SUBTITULO = {
  gerencia: 'Rentabilidad, alertas de margen y control de facturas de proveedores.',
  bodega: 'Inventario con historial que no se puede alterar.',
  tecnico: 'La app del técnico: funciona incluso sin señal.',
}

/**
 * Demo interactiva pública (/demo, enlazada desde el QR del tríptico). No pasa por AppGate ni por el login, y no llama a la API:
 * todo es estado local con datos de ejemplo (src/domain/demo.js) y las mismas reglas del sistema real.
 */
export function DemoPage() {
  const [vista, setVista] = useState('gerencia')
  const irAGerencia = useCallback(() => setVista('gerencia'), [])
  const { iniciar } = useTourDemo(irAGerencia)
  const Vista = VISTA[vista]

  useEffect(() => {
    const previo = document.title
    document.title = 'Demo interactiva · FYAG ERP'
    return () => { document.title = previo }
  }, [])

  return (
    <div className="min-h-full bg-canvas">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div role="note" className="flex items-center justify-center gap-2 bg-deep px-4 py-1.5 text-center text-xs font-medium text-white">
          <FlaskConical className="h-3.5 w-3.5 shrink-0 text-ice" aria-hidden="true" />
          Modo Demo Interactivo — Datos de ejemplo (sin riesgo)
        </div>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
          <BrandMark height={30} className="hidden sm:block" />
          <nav aria-label="Vistas de la demo" data-tour="demo-vistas" className="order-last flex w-full gap-1 rounded-xl bg-slate-100 p-1 sm:order-none sm:w-auto">
            {VISTAS_DEMO.map((v) => {
              const Icon = ICONO[v.id]
              const activa = v.id === vista
              return (
                <button key={v.id} type="button" onClick={() => setVista(v.id)} aria-pressed={activa}
                  className={cn('flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors sm:flex-none',
                    activa ? 'bg-surface text-ink shadow-sm' : 'text-ink-soft hover:text-ink')}>
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">{v.corto}</span>
                  <span className="hidden sm:inline">{v.label}</span>
                </button>
              )
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={iniciar} data-tour="demo-repetir"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-sm font-medium text-ink hover:bg-slate-100">
              <PlayCircle className="h-4 w-4 text-brand" aria-hidden="true" />Repetir recorrido
            </button>
            <Link to="/login" className="hidden h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-ink-soft hover:bg-slate-100 hover:text-ink md:flex">
              <LogIn className="h-4 w-4" aria-hidden="true" />Ingresar al sistema
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-5">
          <h1 className="t-display text-2xl text-ink sm:text-3xl">{VISTAS_DEMO.find((v) => v.id === vista).label}</h1>
          <p className="mt-1 text-sm text-ink-soft">{SUBTITULO[vista]}</p>
        </div>
        <Vista />
        <p className="mt-10 text-center text-xs text-ink-faint">Frío y Agroindustria SpA · Demo con datos ficticios. Los cambios se borran al recargar la página.</p>
      </main>
    </div>
  )
}
