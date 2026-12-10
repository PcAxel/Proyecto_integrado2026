import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, ClipboardCheck, CloudUpload, Loader2, Smartphone, Snowflake, Wifi, WifiOff } from 'lucide-react'
import { Badge, Button, NumberField, Select, Textarea, cn } from '@/components/ui'
import { formatFechaHora, isoLocal } from '@/domain/format'
import { CHECKS_HOJA_DEMO, OBRAS_DEMO, validarHojaDemo } from '@/domain/demo'

const ENVIO_MS = 1400 // lo que tarda la demo en "enviar" la cola al volver la señal

const VACIA = { obra_id: 'OB-0041', horas: 4, checks: ['presion', 'fugas'], notas: '' }

export function VistaTecnico() {
  const [sinSenal, setSinSenal] = useState(false)
  const [hoja, setHoja] = useState(VACIA)
  const [hojas, setHojas] = useState([]) // { id, obra_id, horas, fecha, estado: 'EN_TELEFONO'|'ENVIANDO'|'ENVIADA' }
  const [error, setError] = useState(null)
  const correlativo = useRef(1)

  const pendientes = hojas.filter((h) => h.estado === 'EN_TELEFONO').length

  // Al volver la señal, la cola del teléfono se envía sola.
  useEffect(() => {
    if (sinSenal || !pendientes) return undefined
    setHojas((hs) => hs.map((h) => (h.estado === 'EN_TELEFONO' ? { ...h, estado: 'ENVIANDO' } : h)))
    const id = setTimeout(() => {
      setHojas((hs) => hs.map((h) => (h.estado === 'ENVIANDO' ? { ...h, estado: 'ENVIADA' } : h)))
      toast.success('Señal recuperada', { description: `${pendientes} hoja(s) de servicio enviada(s) a la oficina.` })
    }, ENVIO_MS)
    return () => clearTimeout(id)
  }, [sinSenal]) // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = (e) => {
    e.preventDefault()
    const problema = validarHojaDemo(hoja)
    setError(problema)
    if (problema) return
    const nueva = { id: `HS-DEMO-${correlativo.current++}`, obra_id: hoja.obra_id, horas: hoja.horas, checks: hoja.checks.length, fecha: isoLocal(), estado: sinSenal ? 'EN_TELEFONO' : 'ENVIADA' }
    setHojas((hs) => [nueva, ...hs])
    setHoja(VACIA)
    if (sinSenal) toast('Guardada en el teléfono', { description: 'Se enviará sola cuando vuelva la señal.' })
    else toast.success('Hoja de servicio enviada', { description: 'La oficina ya la puede revisar.' })
  }

  const alternarCheck = (id) => setHoja((h) => ({ ...h, checks: h.checks.includes(id) ? h.checks.filter((c) => c !== id) : [...h.checks, id] }))

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_1fr]">
      {/* Marco de teléfono: así se ve la app de terreno instalada en el celular del técnico. */}
      <div className="mx-auto w-full max-w-sm overflow-hidden rounded-[2rem] border-[6px] border-deep bg-canvas shadow-pop" data-tour="demo-movil">
        <div className={cn('flex items-center justify-between px-4 py-2 text-xs font-medium text-white transition-colors', sinSenal ? 'bg-crit' : 'bg-deep')}>
          <span className="flex items-center gap-1.5"><Smartphone className="h-3.5 w-3.5" aria-hidden="true" />FYAG Terreno</span>
          <span className="flex items-center gap-1.5" role="status">
            {sinSenal ? <WifiOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Wifi className="h-3.5 w-3.5" aria-hidden="true" />}
            {sinSenal ? 'Sin señal' : 'Conectado'}
          </span>
        </div>

        <div className="space-y-4 p-4">
          <button type="button" onClick={() => setSinSenal((v) => !v)} aria-pressed={sinSenal}
            className={cn('flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition-colors', sinSenal ? 'border-crit bg-crit-bg text-crit' : 'border-line-strong bg-surface text-ink active:bg-slate-100')}>
            <Snowflake className="h-7 w-7 shrink-0" aria-hidden="true" />
            <span>
              <span className="block text-base font-semibold">{sinSenal ? 'Salir de la cámara de frío' : 'Modo sin señal (Cámara de frío)'}</span>
              <span className="block text-xs opacity-80">{sinSenal ? 'Toca para recuperar la señal y enviar lo pendiente' : 'Simula que entras a una cámara sin cobertura'}</span>
            </span>
          </button>

          <form onSubmit={guardar} className="space-y-3 rounded-2xl bg-surface p-4 shadow-card">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink"><ClipboardCheck className="h-4 w-4 text-brand" aria-hidden="true" />Hoja de servicio rápida</p>
            <Select label="Obra" value={hoja.obra_id} onChange={(e) => setHoja({ ...hoja, obra_id: e.target.value })}
              options={Object.entries(OBRAS_DEMO).map(([value, label]) => ({ value, label }))} size="lg" />
            <NumberField label="Horas trabajadas" value={hoja.horas} onChange={(horas) => setHoja({ ...hoja, horas })} min={0.5} max={16} step={0.5} size="lg" />
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium text-ink">Chequeos</legend>
              {CHECKS_HOJA_DEMO.map((c) => (
                <label key={c.id} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-line px-3 text-sm text-ink">
                  <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--c-ok))]" checked={hoja.checks.includes(c.id)} onChange={() => alternarCheck(c.id)} />
                  {c.label}
                </label>
              ))}
            </fieldset>
            <Textarea label="Observaciones" opcional value={hoja.notas} onChange={(e) => setHoja({ ...hoja, notas: e.target.value })} rows={2} placeholder="Ej.: se cambió filtro deshidratador" />
            {error && <p role="alert" className="text-sm font-medium text-crit">{error}</p>}
            <Button type="submit" size="lg" className="w-full" icon={sinSenal ? Smartphone : CloudUpload}>{sinSenal ? 'Guardar en el teléfono' : 'Guardar y enviar'}</Button>
          </form>
        </div>
      </div>

      <div className="space-y-4">
        <div className="card p-5">
          <h2 className="t-display text-lg text-ink">Hojas de hoy</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {pendientes ? <><b className="text-crit">{pendientes} esperando señal.</b> Nada se pierde: se envían solas al salir de la cámara.</> : 'Prueba guardar una hoja con y sin señal.'}
          </p>
          <ul className="mt-4 space-y-2">
            {hojas.length === 0 && <li className="rounded-lg border border-dashed border-line-strong p-4 text-center text-sm text-ink-soft">Aún no guardas hojas en esta demo.</li>}
            {hojas.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{OBRAS_DEMO[h.obra_id]}</p>
                  <p className="text-xs text-ink-soft">{formatFechaHora(h.fecha)} · {h.horas} h · {h.checks} chequeo(s)</p>
                </div>
                {h.estado === 'EN_TELEFONO' && <Badge tone="warn" icon={Smartphone}>En el teléfono</Badge>}
                {h.estado === 'ENVIANDO' && <Badge tone="info" icon={Loader2}>Enviando…</Badge>}
                {h.estado === 'ENVIADA' && <Badge tone="ok" icon={CheckCircle2}>Enviada</Badge>}
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-5 text-sm text-ink-soft">
          <p><b className="text-ink">¿Por qué importa?</b> En una cámara de frío o un fundo sin cobertura, el técnico no puede esperar a tener señal. La app guarda el trabajo en el teléfono y lo envía sola apenas vuelve la conexión.</p>
        </div>
      </div>
    </div>
  )
}
