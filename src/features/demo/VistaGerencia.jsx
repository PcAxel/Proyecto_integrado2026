import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileWarning, Lock, LockOpen, Percent, Scale, TrendingUp } from 'lucide-react'
import { Badge, Button, Card, KpiTile, Mono, Textarea, cn } from '@/components/ui'
import { MarginGauge } from '@/components/domain'
import { formatCLP } from '@/domain/money'
import { formatPct } from '@/domain/format'
import { MARGEN_MINIMO, MARGEN_OBJETIVO, puedeAprobarPresupuesto, semaforoMargen, simularRentabilidad } from '@/domain/rentabilidad'
import { ESTADO_CONCILIACION, describirDiscrepancia, motivoLiberacionValido } from '@/domain/conciliacion'
import { CLIENTES_DEMO, CONCILIACION_DEMO, PRESUPUESTOS_DEMO, SIMULACION_DEMO, discrepanciasDemo, margenPonderado } from '@/domain/demo'

const TONO_SEMAFORO = { ROJO: 'crit', AMBAR: 'warn', VERDE: 'ok' }

function Simulador() {
  const s = SIMULACION_DEMO
  const [precio, setPrecio] = useState(s.precio_inicial)
  const r = simularRentabilidad({ ...s, precio_venta_neto: precio })
  // Quien aprueba en la demo es Finanzas: bajo el mínimo, la regla real exige a Gerencia.
  const aprobacion = puedeAprobarPresupuesto('ADMINISTRACION', r)
  const pasos = 10_000

  return (
    <Card title="Simulador de Rentabilidad" subtitle={s.titulo} icon={TrendingUp} data-tour="demo-simulador">
      <div className="space-y-5">
        <div className="space-y-4">
          <label htmlFor="demo-precio" className="block text-sm font-medium text-ink">Precio de venta neto (mueve la barra)</label>
          <div className="flex items-center gap-3">
            <input id="demo-precio" type="range" min={s.precio_min} max={s.precio_max} step={pasos} value={precio}
              onChange={(e) => setPrecio(Number(e.target.value))} className="h-11 w-full cursor-pointer accent-[rgb(var(--c-brand))]"
              aria-valuetext={formatCLP(precio)} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPrecio((p) => Math.max(s.precio_min, p - 50_000))}>− $50.000</Button>
            <Mono className="text-center text-xl font-semibold text-ink">{formatCLP(precio)}</Mono>
            <Button variant="secondary" size="sm" onClick={() => setPrecio((p) => Math.min(s.precio_max, p + 50_000))}>+ $50.000</Button>
          </div>
          <Button variant="ghost" size="sm" className="w-full" onClick={() => setPrecio(r.precioSugerido)}>Usar precio sugerido para {MARGEN_OBJETIVO} % ({formatCLP(r.precioSugerido)})</Button>
          <MarginGauge pct={r.margenPct} />
          {r.bajoMinimo ? (
            <div role="alert" className="flex gap-3 rounded-xl border border-crit/40 bg-crit-bg p-4 text-crit animate-pop">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-semibold">Alerta: margen de {formatPct(r.margenPct)}, bajo el mínimo de {MARGEN_MINIMO} %.</p>
                <p className="mt-1">{aprobacion.motivo} Ganancia de esta obra: {formatCLP(r.margenMonto)}.</p>
              </div>
            </div>
          ) : (
            <div className="flex gap-3 rounded-xl border border-ok/30 bg-ok-bg p-4 text-ok">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="text-sm"><span className="font-semibold">Margen de {formatPct(r.margenPct)}.</span> Finanzas puede aprobarlo sin escalar a Gerencia.</p>
            </div>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
          {[['Materiales', r.costoMateriales], ['Mano de obra', r.costoManoObra], ['Traslado y viáticos', r.costoAdicionales], ['Costo total', r.costoTotal], ['Venta neta', r.ventaNeto], ['Ganancia', r.margenMonto]].map(([k, v]) => (
            <div key={k} className="flex flex-col">
              <dt className="text-ink-soft">{k}</dt>
              <dd><Mono className={cn('font-medium', k === 'Ganancia' && v < 0 && 'text-crit')}>{formatCLP(v)}</Mono></dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  )
}

function Conciliacion() {
  const c = CONCILIACION_DEMO
  const discrepancias = useMemo(() => discrepanciasDemo(c.lineas), [c.lineas])
  const retenido = discrepancias.reduce((a, d) => a + d.monto_neto, 0)
  const [motivo, setMotivo] = useState('')
  const [liberada, setLiberada] = useState(false)
  const estado = ESTADO_CONCILIACION[liberada ? 'LIBERADA' : 'BLOQUEADA_POR_DISCREPANCIA']

  return (
    <Card title="Conciliación a Tres Vías" subtitle={c.factura} icon={Scale} data-tour="demo-conciliacion"
      action={<Badge tone={estado.tone} icon={liberada ? LockOpen : Lock}>{estado.label}</Badge>}>
      <p className="text-sm text-ink-soft">El sistema cruza lo que se <b className="text-ink">pidió</b> ({c.orden}), lo que <b className="text-ink">llegó a bodega</b> ({c.recepcion}) y lo que el proveedor <b className="text-ink">cobra</b>. Si no calzan, la factura no se paga.</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[32rem] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
              <th className="py-2 pr-3 font-medium">Artículo</th>
              <th className="px-2 py-2 text-right font-medium">Pedido</th>
              <th className="px-2 py-2 text-right font-medium">Recibido</th>
              <th className="px-2 py-2 text-right font-medium">Facturado</th>
              <th className="py-2 pl-2 text-right font-medium">Precio factura</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {c.lineas.map((l) => {
              const faltante = l.facturado > l.recibido
              const caro = l.precio_factura > l.precio_orden
              return (
                <tr key={l.articulo} className={cn((faltante || caro) && 'bg-crit-bg/50')}>
                  <td className="py-2 pr-3 text-ink">{l.articulo}</td>
                  <td className="px-2 py-2 text-right"><Mono>{l.pedido}</Mono></td>
                  <td className={cn('px-2 py-2 text-right', faltante && 'font-semibold text-crit')}><Mono>{l.recibido}</Mono></td>
                  <td className={cn('px-2 py-2 text-right', faltante && 'font-semibold text-crit')}><Mono>{l.facturado}</Mono></td>
                  <td className={cn('py-2 pl-2 text-right', caro && 'font-semibold text-crit')}><Mono>{formatCLP(l.precio_factura)}</Mono>{caro && <span className="block text-[11px] text-ink-soft">pactado {formatCLP(l.precio_orden)}</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 space-y-1.5 text-sm">
        {discrepancias.map((d) => (
          <li key={d.articulo + d.tipo} className="flex gap-2 text-crit"><FileWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span><b>{d.articulo}:</b> {describirDiscrepancia(d)}</span></li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
        <p className="text-sm text-ink-soft">Monto retenido al proveedor</p>
        <Mono className="text-xl font-semibold text-crit">{formatCLP(retenido)}</Mono>
      </div>
      {liberada ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-brand-dark"><LockOpen className="h-4 w-4" aria-hidden="true" />Liberada por Finanzas con motivo: «{motivo.trim()}». Queda registrado en la auditoría.</p>
      ) : (
        <div className="mt-4 space-y-2">
          <Textarea label="Prueba liberarla como Finanzas (motivo, mín. 10 caracteres)" value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2}
            placeholder="Ej.: El proveedor emitirá nota de crédito por los 4 cilindros faltantes" />
          <Button variant="secondary" icon={LockOpen} disabled={!motivoLiberacionValido(motivo)} onClick={() => setLiberada(true)}>Liberar factura</Button>
        </div>
      )}
    </Card>
  )
}

export function VistaGerencia() {
  const margen = margenPonderado(PRESUPUESTOS_DEMO)
  const ventas = PRESUPUESTOS_DEMO.filter((p) => p.estado === 'APROBADO').reduce((a, p) => a + p.venta_neto, 0)
  const conMargen = PRESUPUESTOS_DEMO.map((p) => ({ ...p, pct: margenPonderado([p]) }))
  const bajoMinimo = conMargen.filter((p) => p.pct < MARGEN_MINIMO).length

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile tour="demo-margen" label="Margen ponderado" value={formatPct(margen)} icon={Percent} tone={TONO_SEMAFORO[semaforoMargen(margen)]} hint="Ganancia real de todo lo vendido, ponderada por monto" />
        <KpiTile label="Ventas aprobadas" value={formatCLP(ventas)} icon={TrendingUp} hint="Trimestre en curso" />
        <KpiTile label="Presupuestos bajo 20 %" value={String(bajoMinimo)} icon={AlertTriangle} tone={bajoMinimo ? 'crit' : 'ok'} hint="Requieren visto bueno de Gerencia" />
        <KpiTile label="Facturas bloqueadas" value="1" icon={Lock} tone="crit" hint="Retenidas por no calzar con lo recibido" />
      </div>
      <Card title="Margen por presupuesto" subtitle="Cada obra con su semáforo de rentabilidad" padded={false}>
        <ul className="divide-y divide-line">
          {conMargen.map((p) => (
            <li key={p.id} className="grid gap-1 px-5 py-3 sm:grid-cols-[1fr_12rem] sm:items-center sm:gap-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{p.titulo}</p>
                <p className="text-xs text-ink-soft"><Mono>{p.id}</Mono> · {CLIENTES_DEMO[p.cliente_id]} · {formatCLP(p.venta_neto)}</p>
              </div>
              <MarginGauge pct={p.pct} compact />
            </li>
          ))}
        </ul>
      </Card>
      <div className="grid gap-5 xl:grid-cols-2">
        <Simulador />
        <Conciliacion />
      </div>
    </div>
  )
}
