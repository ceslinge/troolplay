import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { followGrowth } from './followGrowth'
import { readSession, SCROLL_KEY, storeSession } from './storage'

// Assez pour revenir de loin ; au-delà, on oublie les plus anciennes.
const KEPT = 50
// Le temps que la page revienne à sa hauteur : les listes arrivent après elle.
const SETTLE_MS = 2000

function positions(): Record<string, number> {
  try {
    return JSON.parse(readSession(SCROLL_KEY) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

/** Une place retenue pour cette page : on y revient, plutôt qu'à son ancre (useScrollToHash). */
export function hasPlace(key: string): boolean {
  return key in positions()
}

function remember(key: string, y: number) {
  const all = positions()
  delete all[key]
  all[key] = Math.round(y)
  storeSession(SCROLL_KEY, JSON.stringify(Object.fromEntries(Object.entries(all).slice(-KEPT))))
}

/**
 * Le chemin et le retour (#229) : en avançant vers une page, on part du haut ; en revenant
 * (précédent, « Retour à… »), on retrouve sa place, même quand les cartes arrivent après la
 * page. Les ancres (#traces) sont l'affaire de useScrollToHash.
 */
export function useScrollMemory() {
  const location = useLocation()
  const navigation = useNavigationType()
  // La page affichée maintenant : un défilement qui arrive en retard, pendant qu'on change de
  // page (remise en haut, page plus courte), ne s'inscrit pas au compte de la précédente.
  const shown = useRef(location.key)
  useLayoutEffect(() => {
    shown.current = location.key
  }, [location.key])

  // C'est le site qui décide : le navigateur viserait trop tôt, avant les cartes.
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  }, [])

  // En quittant une page, on note où on en était.
  useEffect(() => {
    const key = location.key
    let frame = 0
    const save = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (shown.current === key) remember(key, window.scrollY)
      })
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => {
      window.removeEventListener('scroll', save)
      cancelAnimationFrame(frame)
    }
  }, [location.key])

  useLayoutEffect(() => {
    if (navigation !== 'POP') {
      if (!location.hash) window.scrollTo(0, 0)
      return
    }
    const target = positions()[location.key]
    if (!target) return
    // On y retourne à mesure que la page grandit, jusqu'à l'atteindre.
    return followGrowth(() => {
      window.scrollTo(0, target)
      return Math.abs(window.scrollY - target) < 2
    }, SETTLE_MS)
  }, [location.key, location.hash, navigation])
}
