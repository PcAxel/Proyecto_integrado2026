/**
 * Tutorial guiado por rol. Puro: sin React ni DOM. Cada paso apunta a un elemento real de la pantalla (`[data-tour="…"]`);
 * `elemento` admite varios candidatos en orden (el primero que esté visible), para que el paso sirva aunque la persona esté en otra pantalla.
 */

/** Selector de un elemento marcado con `data-tour`. */
export const t = (nombre) => `[data-tour="${nombre}"]`

export const claveTourVisto = (rol) => `tour_visto_${rol}`

const BIENVENIDA = { titulo: 'Bienvenido a FYAG ERP', texto: 'Te mostramos en un minuto lo más importante para tu trabajo. Puedes avanzar paso a paso, omitirlo o cerrarlo cuando quieras.' }
const ASISTENTE = { elemento: [t('asistente-ia')], titulo: 'Asistente de IA', texto: 'Pregúntale en lenguaje natural: te responde con tus datos, abre pantallas y, según tu rol, genera reportes.', lado: 'left' }
const MENU = { elemento: [t('menu')], titulo: 'Menú de módulos', texto: 'Aquí están solo los módulos que tu rol puede usar.', lado: 'right' }
const FIN = { elemento: [t('ayuda')], titulo: 'Repite el tutorial cuando quieras', texto: 'Con este botón (?) vuelves a ver la guía en cualquier momento.', lado: 'bottom' }

const GENERICO = [BIENVENIDA, MENU, { elemento: [t('buscar')], titulo: 'Búsqueda global', texto: 'Encuentra obras, presupuestos, clientes y pantallas con Ctrl+K (⌘K en Mac).' }, { elemento: [t('campanita')], titulo: 'Avisos', texto: 'La campanita te avisa cuando algo necesita tu atención.' }, ASISTENTE, FIN]

/** Pasos por rol de la interfaz (`user.rol`). Los roles sin guía propia usan la general. */
export const TOUR_POR_ROL = {
  ADMIN_GENERAL: [
    BIENVENIDA,
    { elemento: [t('kpi-margen'), t('nav-inicio')], titulo: 'Margen ponderado', texto: 'El margen real de todo lo que vendes, ponderado por monto. En rojo o naranja, hay presupuestos bajo el mínimo de 20 %.' },
    { elemento: [t('bandeja'), t('nav-inicio')], titulo: 'Bandeja de pendientes', texto: 'Lo que espera tu decisión, ordenado por urgencia: presupuestos de margen bajo, aprobaciones y cierres.' },
    MENU,
    { elemento: [t('nav-auditoria')], titulo: 'Log de Auditoría', texto: 'Quién cambió qué y cuándo. Los registros no se pueden editar.', lado: 'right' },
    ASISTENTE, FIN,
  ],
  ADMINISTRACION: [
    BIENVENIDA,
    { elemento: [t('bandeja'), t('nav-presupuestos')], titulo: 'Presupuestos pendientes', texto: 'Los presupuestos enviados a aprobación aparecen aquí y en tu campanita. Ábrelos desde Presupuestos para aprobarlos o rechazarlos.', lado: 'right' },
    { elemento: [t('simulador'), t('nav-presupuestos')], titulo: 'Simulador de rentabilidad', texto: 'Al abrir un presupuesto verás su margen en vivo. Bajo 20 % solo la Gerencia puede aprobarlo.', lado: 'right' },
    { elemento: [t('conciliacion'), t('nav-compras')], titulo: 'Conciliación a tres vías', texto: 'Cruza orden de compra, recepción y factura. Las facturas con diferencias quedan bloqueadas y con su monto retenido hasta que las liberes.', lado: 'right' },
    MENU, ASISTENTE, FIN,
  ],
  SUPERVISOR: [
    BIENVENIDA,
    { elemento: [t('nav-obras')], titulo: 'Obras activas', texto: 'Tus obras en curso: delega técnicos, sigue el avance y cierra con auditoría.', lado: 'right' },
    { elemento: [t('obras-nueva'), t('nav-obras')], titulo: 'Emergencias (CU30)', texto: 'Una emergencia o garantía puede abrirse sin presupuesto previo; queda marcada para regularizarla después.', lado: 'bottom' },
    { elemento: [t('nav-presupuestos')], titulo: 'Presupuestos', texto: 'Arma presupuestos y revisa su margen antes de enviarlos a aprobación.', lado: 'right' },
    { elemento: [t('nav-terreno')], titulo: 'Auditoría de Terreno', texto: 'Revisa las hojas de servicio, las fotos y el GPS que envían los técnicos.', lado: 'right' },
    MENU, ASISTENTE, FIN,
  ],
  BODEGA: [
    BIENVENIDA,
    { elemento: [t('bodega-cardex'), t('nav-bodega')], titulo: 'Bodega y Cardex inmutable', texto: 'Cada entrada, retiro o ajuste queda en el Cardex y no se borra: una corrección es un movimiento nuevo.', lado: 'bottom' },
    { elemento: [t('alertas'), t('nav-bodega')], titulo: 'Alertas de stock mínimo', texto: 'Los artículos bajo el mínimo (o en nivel crítico) se avisan con color, ícono y texto.', lado: 'top' },
    { elemento: [t('bodega-conteo'), t('nav-bodega')], titulo: 'Conteo físico', texto: 'Registra lo que cuentas en la bodega y compáralo con el sistema.', lado: 'bottom' },
    { elemento: [t('bodega-escaner'), t('nav-bodega')], titulo: 'Escáner QR', texto: 'Escanea el código del producto para ver su stock y descontarlo a una obra.', lado: 'bottom' },
    MENU, ASISTENTE, FIN,
  ],
  TECNICO: [
    BIENVENIDA,
    { elemento: [t('pwa-senal')], titulo: 'Tu conexión', texto: 'Dice si hay señal. Sin señal igual puedes trabajar: lo que hagas se guarda y se envía solo.', lado: 'bottom' },
    { elemento: [t('pwa-asistencia')], titulo: 'Marcar entrada', texto: 'Marca tu entrada y tu salida del día.', lado: 'bottom' },
    { elemento: [t('pwa-hoja')], titulo: 'Hoja de servicio', texto: 'Cuenta lo que hiciste hoy en la obra, con fotos y firma.', lado: 'bottom' },
    { elemento: [t('pwa-retiro')], titulo: 'Pedir materiales', texto: 'Pide a Bodega lo que necesitas para la obra.', lado: 'top' },
    { elemento: [t('pwa-sync')], titulo: 'Envíos pendientes', texto: 'Lo que aún no se ha enviado por falta de señal espera aquí.', lado: 'top' },
    FIN,
  ],
}

/** ¿Hay una guía propia para el rol? Si no, se usa la general. */
export const pasosDelRol = (rol) => TOUR_POR_ROL[rol] ?? GENERICO

/**
 * Resuelve los pasos contra la pantalla actual. `visible(selector)` devuelve el elemento visible o null.
 * Un paso sin elemento (la bienvenida) queda centrado; uno cuyos candidatos no están en pantalla se omite.
 * @returns {Array<{elemento: Element|null, titulo: string, texto: string, lado?: string}>}
 */
export function resolverPasos(pasos, visible) {
  return pasos.flatMap((p) => {
    if (!p.elemento) return [{ ...p, elemento: null }]
    const el = p.elemento.map((s) => visible(s)).find(Boolean)
    return el ? [{ ...p, elemento: el }] : []
  })
}
