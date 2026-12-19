import type { StorySummary } from '../api/stories'
import { forget, LEGACY_HOME_SEEN_KEY, OPENED_STORIES_KEY, readStored, SEEN_KEY, SINCE_KEY, store } from './storage'
import { useMarks } from './useFollow'

/**
 * « Nouveau » (#229) : une histoire d'un personnage que je suis, parue depuis ma visite précédente,
 * que je n'ai pas encore ouverte. Le ruban se décolle quand je la lis.
 *
 * Tout reste dans le navigateur : chaque appareil a ses rubans, et le serveur n'apprend rien de
 * ce qu'on lit.
 */

// Une visite se termine après ce temps sans ouvrir le site : recharger, changer d'onglet ou
// revenir dans l'heure, c'est encore la même visite.
const VISIT_GAP = 6 * 60 * 60 * 1000
// Assez pour des semaines de lecture ; les plus anciennes ne sont plus nouvelles de toute façon.
const OPENED_MAX = 500

function startVisit(now: number): number {
  const seen = Number(readStored(SEEN_KEY)) || 0
  let since = Number(readStored(SINCE_KEY)) || 0
  // La toute première visite : rien n'est nouveau, tout l'est.
  if (!seen) since = now
  // Une nouvelle visite : ce qui est paru depuis la fin de la précédente est nouveau.
  else if (now - seen > VISIT_GAP) since = seen
  store(SINCE_KEY, String(since))
  store(SEEN_KEY, String(now))
  forget(LEGACY_HOME_SEEN_KEY)
  return since
}

// Une fois par chargement de page : la limite reste la même tant qu'on navigue.
const since = startVisit(Date.now())

function readOpened(): number[] {
  try {
    const ids: unknown = JSON.parse(readStored(OPENED_STORIES_KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter((id): id is number => typeof id === 'number') : []
  } catch {
    return []
  }
}

/** Je viens de l'ouvrir : son ruban se décolle. */
export function markOpened(storyId: number) {
  const opened = readOpened().filter((id) => id !== storyId)
  store(OPENED_STORIES_KEY, JSON.stringify([...opened, storyId].slice(-OPENED_MAX)))
}

/** De quoi dire, carte par carte, si une histoire est nouvelle pour moi. */
export function useFresh(): (story: StorySummary) => boolean {
  const followed = useMarks().characters
  const opened = new Set(readOpened())
  return (story) =>
    story.character !== null &&
    followed.has(story.character.id) &&
    story.published_at !== null &&
    Date.parse(story.published_at) > since &&
    !opened.has(story.id)
}
