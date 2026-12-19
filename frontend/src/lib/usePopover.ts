import { type RefObject, useEffect, useLayoutEffect, useState } from 'react'

export type Place = { top: number; left: number; minWidth: number; maxHeight: number; above: boolean }

const GAP = 4

/**
 * Ce qui s'ouvre d'un bouton et vit hors de la page (une liste, un menu) : le bord déchiré d'une
 * feuille le couperait, et les cartes voisines, penchées, passeraient dessus. On le pose sous le
 * bouton, ou au-dessus quand la place manque en bas de l'écran ; aligné sur son bord gauche, ou
 * droit (end). Un clic ou un toucher ailleurs le referme.
 */
export function usePopover(
  open: boolean,
  close: () => void,
  anchor: RefObject<HTMLElement | null>,
  popup: RefObject<HTMLElement | null>,
  align: 'start' | 'end' = 'start',
): Place | null {
  const [place, setPlace] = useState<Place | null>(null)

  useLayoutEffect(() => {
    if (!open) return
    function measure() {
      const rect = anchor.current?.getBoundingClientRect()
      if (!rect) return
      const below = window.innerHeight - rect.bottom - GAP * 3
      const aboveSpace = rect.top - GAP * 3
      const above = below < 200 && aboveSpace > below
      const width = popup.current?.offsetWidth ?? rect.width
      const start = align === 'end' ? rect.right - width : rect.left
      setPlace({
        top: above ? rect.top - GAP : rect.bottom + GAP,
        left: Math.max(GAP, Math.min(start, window.innerWidth - Math.max(width, rect.width) - GAP)),
        minWidth: rect.width,
        maxHeight: Math.min(320, above ? aboveSpace : below),
        above,
      })
    }
    measure()
    // Mesuré une seconde fois une fois la largeur du menu connue.
    const frame = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open, anchor, popup, align])

  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      const target = event.target as Node
      if (!anchor.current?.contains(target) && !popup.current?.contains(target)) close()
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open, close, anchor, popup])

  return open ? place : null
}
