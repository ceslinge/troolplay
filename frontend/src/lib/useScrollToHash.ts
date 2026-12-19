import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { followGrowth } from './followGrowth'

// Le temps que les listes au-dessus de la section finissent d'arriver.
const SETTLE_MS = 1500

/**
 * Un lien vers une ancre (#decisions, #traces…) : on y descend une fois le contenu arrivé. Le
 * navigateur ne le fait pas seul, la page se remplissant après coup. Et si ce qui est au-dessus
 * arrive encore ensuite (une liste d'histoires), la section serait repoussée : on la suit un
 * court moment, sauf si la personne fait déjà défiler elle-même.
 */
export function useScrollToHash(id: string | undefined, ready: boolean) {
  const { hash } = useLocation()
  useEffect(() => {
    if (!id || !ready || hash !== `#${id}`) return
    const target = document.getElementById(id)
    if (!target) return
    return followGrowth(() => target.scrollIntoView({ block: 'start' }), SETTLE_MS)
  }, [id, ready, hash])
}
