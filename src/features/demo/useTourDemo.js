import { useCallback, useEffect, useRef } from 'react'
import { resolverPasos, t } from '@/domain/tour'

const ESPERA_MS = 700 // deja que la vista termine de dibujarse

/** Recorrido comercial de la demo: 5 pasos, sin tecnicismos. Todos apuntan a la vista de Gerencia o a la barra de la demo. */
export const PASOS_DEMO = [
  { elemento: [t('demo-vistas')], titulo: 'Pruébalo sin riesgo', texto: 'Esta es una demo con datos de ejemplo: nada de lo que hagas afecta a la empresa. Con estos botones cambias entre Gerencia, Bodega y Técnico en terreno.', lado: 'bottom' },
  { elemento: [t('demo-margen')], titulo: 'Sabes cuánto ganas de verdad', texto: 'El margen ponderado muestra la ganancia real de todo lo vendido. Las obras grandes pesan más, como en la vida real.', lado: 'bottom' },
  { elemento: [t('demo-simulador')], titulo: 'Cotiza sin perder plata', texto: 'Mueve el precio y mira el margen en vivo. Si baja del 20 %, salta una alerta roja y la cotización necesita el visto bueno de Gerencia.', lado: 'top' },
  { elemento: [t('demo-conciliacion')], titulo: 'No pagas lo que no llegó', texto: 'El sistema compara lo pedido, lo recibido y lo facturado. Si no calzan, la factura queda bloqueada y el dinero retenido.', lado: 'top' },
  { elemento: [t('demo-repetir')], titulo: 'Ahora te toca a ti', texto: 'Prueba Bodega (el inventario que no se puede borrar) y Técnico (trabajar sin señal). Con este botón repites el recorrido cuando quieras.', lado: 'bottom' },
]

const visible = (selector) => [...document.querySelectorAll(selector)].find((el) => el.getClientRects().length > 0) ?? null

/**
 * Recorrido guiado de /demo con driver.js (cargado solo al usarlo). Se abre solo al entrar y con `iniciar` (botón «Repetir recorrido»).
 * `antes` deja la pantalla lista (vuelve a la vista de Gerencia) antes de buscar los elementos.
 */
export function useTourDemo(antes) {
  const activo = useRef(null)

  const iniciar = useCallback(async () => {
    if (activo.current) return
    antes?.()
    await new Promise((r) => setTimeout(r, 60)) // un cuadro para que React pinte la vista de Gerencia
    const pasos = resolverPasos(PASOS_DEMO, visible)
    if (!pasos.length) return
    const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css'), import('@/features/tour/tour.css')])
    const guia = driver({
      steps: pasos.map((p) => ({ element: p.elemento ?? undefined, popover: { title: p.titulo, description: p.texto, side: p.lado ?? 'bottom', align: 'center' } })),
      popoverClass: 'fyag-tour',
      showProgress: true,
      progressText: '{{current}} de {{total}}',
      nextBtnText: 'Siguiente',
      doneBtnText: 'Empezar a probar',
      showButtons: ['next', 'close'],
      allowClose: true,
      stagePadding: 6,
      overlayOpacity: 0.6,
      onPopoverRender: (popover) => {
        const omitir = document.createElement('button')
        omitir.type = 'button'
        omitir.className = 'fyag-tour-omitir'
        omitir.textContent = 'Omitir'
        omitir.addEventListener('click', () => guia.destroy())
        popover.footerButtons.prepend(omitir)
      },
      onDestroyed: () => { activo.current = null },
    })
    activo.current = guia
    guia.drive()
  }, [antes])

  useEffect(() => {
    const id = setTimeout(iniciar, ESPERA_MS)
    return () => clearTimeout(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { activo.current?.destroy() }, [])

  return { iniciar }
}
