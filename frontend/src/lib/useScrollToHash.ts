import { useIsFetching } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { hasPlace } from './useScrollMemory'
import { followGrowth, STOP_EVENTS } from './followGrowth'

// Le temps que les listes au-dessus de la section finissent d'arriver.
const SETTLE_MS = 1500
// Au-delà, la page est arrivée : une liste rechargée en arrière-plan ne ramène plus à l'ancre.
const ARRIVAL_MS = 5000

/**
 * Un lien vers une ancre (#decisions, #traces…) : on y descend une fois le contenu arrivé. Le
 * navigateur ne le fait pas seul, la page se remplissant après coup. À chaque fois que plus
 * aucune liste ne charge (#229), on y retourne : trop tôt, la page était trop courte pour amener
 * une section du bas en haut. Seulement le temps d'arriver, et jamais après que la personne a
 * fait défiler elle-même.
 */
export function useScrollToHash(id: string | undefined, ready: boolean) {
  const { hash, key } = useLocation()
  // En revenant (précédent, « Retour à… »), c'est la place retenue qui compte, pas l'ancre. Un
  // premier chargement compte aussi comme un retour, mais sans place retenue : l'ancre sert.
  const back = useNavigationType() === 'POP' && hasPlace(key)
  const settled = useIsFetching() === 0
  const arrival = useRef<{ key: string; at: number; left: boolean } | null>(null)

  // Une nouvelle arrivée : on note l'heure, et on guette si la personne prend la main.
  useEffect(() => {
    const now = { key, at: Date.now(), left: false }
    arrival.current = now
    const leave = () => {
      now.left = true
    }
    for (const event of STOP_EVENTS) window.addEventListener(event, leave, { passive: true })
    return () => {
      for (const event of STOP_EVENTS) window.removeEventListener(event, leave)
    }
  }, [key])

  useEffect(() => {
    const now = arrival.current
    if (back || !id || !ready || !settled || hash !== `#${id}` || !now || now.key !== key) return
    if (now.left || Date.now() - now.at > ARRIVAL_MS) return
    const target = document.getElementById(id)
    if (!target) return
    return followGrowth(() => target.scrollIntoView({ block: 'start' }), SETTLE_MS)
  }, [back, id, ready, settled, hash, key])
}
