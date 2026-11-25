import { useCallback, useEffect, useRef } from 'react'
import { claveTourVisto, pasosDelRol, resolverPasos } from '@/domain/tour'

const ESPERA_MS = 1200 // deja que la pantalla cargue sus datos antes de la primera vez

const yaVisto = (rol) => { try { return localStorage.getItem(claveTourVisto(rol)) === '1' } catch { return true } } // sin almacenamiento no se insiste
const marcarVisto = (rol) => { try { localStorage.setItem(claveTourVisto(rol), '1') } catch { /* sin almacenamiento: se vuelve a ofrecer */ } }

/** Primer elemento con ese selector que se vea en pantalla (el menú existe dos veces: escritorio y teléfono). */
const visible = (selector) => [...document.querySelectorAll(selector)].find((el) => el.getClientRects().length > 0) ?? null

/**
 * Tutorial guiado del rol (driver.js, cargado solo al usarlo). Se abre solo la primera vez que la persona entra
 * (y guarda `tour_visto_<rol>` al terminar, omitir o cerrar); `iniciar` lo abre cuando se quiera (botón «?»).
 * @param {string|undefined} rol
 */
export function useTour(rol) {
  const activo = useRef(null)

  const iniciar = useCallback(async () => {
    if (!rol || activo.current) return
    const pasos = resolverPasos(pasosDelRol(rol), visible)
    if (!pasos.length) return
    const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css'), import('./tour.css')])
    const guia = driver({
      steps: pasos.map((p) => ({ element: p.elemento ?? undefined, popover: { title: p.titulo, description: p.texto, side: p.lado ?? 'bottom', align: 'center' } })),
      popoverClass: 'fyag-tour',
      showProgress: true,
      progressText: '{{current}} de {{total}}',
      nextBtnText: 'Continuar',
      prevBtnText: 'Anterior',
      doneBtnText: 'Finalizar',
      showButtons: ['previous', 'next', 'close'],
      allowClose: true,
      stagePadding: 6,
      overlayOpacity: 0.6,
      onPopoverRender: (popover) => {
        const omitir = document.createElement('button')
        omitir.type = 'button'
        omitir.className = 'fyag-tour-omitir'
        omitir.textContent = 'Omitir (Skip)'
        omitir.addEventListener('click', () => guia.destroy())
        popover.footerButtons.prepend(omitir)
      },
      onDestroyed: () => { marcarVisto(rol); activo.current = null }, // termina, omite o cierra con la X: no vuelve a salir solo
    })
    activo.current = guia
    guia.drive()
  }, [rol])

  useEffect(() => {
    if (!rol || yaVisto(rol)) return undefined
    const id = setTimeout(iniciar, ESPERA_MS)
    return () => clearTimeout(id)
  }, [rol, iniciar])

  useEffect(() => () => { activo.current?.destroy() }, [])

  return { iniciar }
}
