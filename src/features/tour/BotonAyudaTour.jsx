import { CircleHelp } from 'lucide-react'
import { cn } from '@/components/ui'

/** Botón discreto «?» de la barra superior: vuelve a abrir el tutorial guiado. `grande` es la versión de la app de terreno. */
export function BotonAyudaTour({ onClick, grande = false, className }) {
  return (
    <button type="button" onClick={onClick} data-tour="ayuda" aria-label="Ayuda: ver el tutorial" title="Ayuda / Tutorial"
      className={cn(grande
        ? 'flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line-strong text-ink active:bg-slate-100'
        : 'flex h-8 w-8 items-center justify-center rounded-md border border-fyag-ice/15 text-fyag-ice transition-colors hover:bg-fyag-deep/30 hover:text-fyag-cream focus:outline-none focus-visible:ring-2 focus-visible:ring-fyag-ice/50', className)}>
      <CircleHelp className={grande ? 'h-6 w-6' : 'h-4 w-4'} aria-hidden="true" />
    </button>
  )
}
