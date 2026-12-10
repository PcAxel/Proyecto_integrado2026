import { useState } from 'react'
import { toast } from 'sonner'
import { BookLock, PackagePlus, RotateCcw, ShieldCheck, Undo2 } from 'lucide-react'
import { Badge, Button, Card, Modal, Mono, NumberField, Textarea, cn } from '@/components/ui'
import { CardexTypeBadge, StockBadge } from '@/components/domain'
import { formatFechaHora, isoLocal } from '@/domain/format'
import { cantidadReingresable, crearReingresoSobrante, crearReversa, esReversa, estaReversado } from '@/domain/cardex'
import { ARTICULOS_DEMO, CARDEX_DEMO, OBRAS_DEMO, stockDemo } from '@/domain/demo'

const nombreArticulo = (id) => ARTICULOS_DEMO.find((a) => a.id === id)?.nombre ?? id
const ahora = () => isoLocal().slice(0, 19)

/** Formulario de Reversar o Reingresar sobre un movimiento. Las reglas (motivo, cantidades, stock) son las del sistema real. */
function AccionMovimiento({ accion, mov, movs, onClose, onCrear }) {
  const reversa = accion === 'reversar'
  const max = reversa ? mov.cantidad : cantidadReingresable(movs, mov.id)
  const [motivo, setMotivo] = useState(reversa ? 'Cantidad mal digitada en el registro' : 'Sobró material en la obra')
  const [cantidad, setCantidad] = useState(Math.min(1, max))
  const [error, setError] = useState(null)

  const confirmar = () => {
    const r = reversa
      ? crearReversa(movs, mov.id, { usuario_id: 'Jefe de Bodega', motivo, fecha: ahora() })
      : crearReingresoSobrante(movs, { salida_id: mov.id, cantidad: cantidad ?? 0, usuario_id: 'Jefe de Bodega', fecha: ahora(), motivo })
    if (!r.ok) { setError(r.error); return }
    onCrear(r.movimiento)
  }

  return (
    <Modal open onClose={onClose} title={reversa ? `Reversar ${mov.id}` : `Reingresar sobrante de ${mov.id}`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button icon={reversa ? Undo2 : PackagePlus} onClick={confirmar}>{reversa ? 'Crear reversa' : 'Registrar reingreso'}</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-ink-soft">
          {reversa
            ? <>El movimiento original <b className="text-ink">no se toca</b>: se agrega un contra-asiento por {mov.cantidad} que lo anula y deja el motivo a la vista.</>
            : <>Devuelve a bodega lo que no se usó en la obra, valorizado al mismo costo de la salida. Puedes reingresar hasta <b className="text-ink">{max}</b>.</>}
        </p>
        {!reversa && <NumberField label="Cantidad a reingresar" value={cantidad} onChange={setCantidad} min={1} max={max} />}
        <Textarea label="Motivo (queda registrado)" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} />
        {error && <p role="alert" className="text-sm font-medium text-crit">{error}</p>}
      </div>
    </Modal>
  )
}

export function VistaBodega() {
  const [movs, setMovs] = useState(CARDEX_DEMO)
  const [nuevos, setNuevos] = useState([])
  const [abierta, setAbierta] = useState(null) // { accion, mov }
  const stock = stockDemo(movs)

  const crear = (m) => {
    setMovs((prev) => [...prev, m])
    setNuevos((prev) => [...prev, m.id])
    setAbierta(null)
    toast.success(`${m.id} agregado al Cardex`, { description: 'El libro solo crece: nada se edita ni se borra.' })
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {ARTICULOS_DEMO.map((a) => (
          <div key={a.id} className="card p-4">
            <p className="text-xs text-ink-soft"><Mono>{a.sku}</Mono></p>
            <p className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-sm font-medium text-ink">{a.nombre}</p>
            <div className="mt-3"><StockBadge stock={stock[a.id]} minimo={a.stock_minimo} unidad={a.unidad} /></div>
          </div>
        ))}
      </div>

      <Card title="Libro de Cardex" subtitle="Cada entrada y salida de bodega, en orden" icon={BookLock} padded={false} data-tour="demo-cardex"
        action={<Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => { setMovs(CARDEX_DEMO); setNuevos([]) }}>Reiniciar</Button>}>
        <div className="flex gap-3 border-b border-line bg-brand-tint/40 px-5 py-3 text-sm text-ink">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
          <p><b>Aquí no existe un botón de borrar.</b> Un error se corrige con un movimiento nuevo (Reversar) y el sobrante de una obra vuelve con Reingresar. Así el historial siempre cuadra.</p>
        </div>
        <ul className="divide-y divide-line">
          {[...movs].reverse().map((m) => {
            const reversado = estaReversado(movs, m.id)
            const puedeReversar = !esReversa(m.tipo) && !reversado
            const puedeReingresar = m.signo < 0 && cantidadReingresable(movs, m.id) > 0
            return (
              <li key={m.id} className={cn('grid gap-2 px-5 py-3 transition-colors md:grid-cols-[minmax(0,1fr)_auto] md:items-center', nuevos.includes(m.id) && 'bg-ok-bg/60')}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Mono className="text-xs font-semibold text-ink">{m.id}</Mono>
                    <CardexTypeBadge tipo={m.tipo} />
                    {reversado && <Badge tone="neutral">Reversado</Badge>}
                    {nuevos.includes(m.id) && <Badge tone="ok">Nuevo</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-ink">
                    <Mono className={cn('font-semibold', m.signo > 0 ? 'text-ok' : 'text-crit')}>{m.signo > 0 ? '+' : '−'}{m.cantidad}</Mono> · {nombreArticulo(m.articulo_id)}
                  </p>
                  <p className="truncate text-xs text-ink-soft">{formatFechaHora(m.fecha)} · {m.obra_id ? OBRAS_DEMO[m.obra_id] : 'Bodega central'} · {m.referencia}</p>
                </div>
                <div className="flex gap-2">
                  {puedeReversar && <Button size="sm" variant="secondary" icon={Undo2} onClick={() => setAbierta({ accion: 'reversar', mov: m })}>Reversar</Button>}
                  {puedeReingresar && <Button size="sm" variant="secondary" icon={PackagePlus} onClick={() => setAbierta({ accion: 'reingresar', mov: m })}>Reingresar</Button>}
                </div>
              </li>
            )
          })}
        </ul>
      </Card>
      {abierta && <AccionMovimiento {...abierta} movs={movs} onClose={() => setAbierta(null)} onCrear={crear} />}
    </div>
  )
}
