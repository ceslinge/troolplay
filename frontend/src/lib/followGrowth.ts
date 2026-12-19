export const STOP_EVENTS = ['wheel', 'touchstart', 'keydown'] as const

/**
 * Viser un endroit d'une page qui grandit encore (les listes arrivent après elle) : go est rappelé
 * à chaque changement de taille, jusqu'à ce qu'il réponde true, que ms soient écoulées, ou que la
 * personne fasse défiler elle-même. Renvoie de quoi arrêter.
 */
export function followGrowth(go: () => boolean | void, ms: number): () => void {
  const follow = new ResizeObserver(() => {
    if (go()) stop()
  })
  const stop = () => {
    follow.disconnect()
    clearTimeout(timer)
    for (const event of STOP_EVENTS) window.removeEventListener(event, stop)
  }
  const timer = setTimeout(stop, ms)
  for (const event of STOP_EVENTS) window.addEventListener(event, stop, { passive: true })
  follow.observe(document.body)
  if (go()) stop()
  return stop
}
