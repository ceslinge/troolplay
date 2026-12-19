import type { ReactNode } from 'react'
import { PlaceContext } from '../lib/place'

/**
 * Le nom d'une page, pour en revenir : « à l'accueil », « à la fiche de Gorrik ». Les liens vers
 * une histoire posés dedans l'emportent, et l'histoire propose « ← Retour à l'accueil ».
 */
function Place({ back, children }: { back: string; children: ReactNode }) {
  return <PlaceContext.Provider value={back}>{children}</PlaceContext.Provider>
}

export default Place
