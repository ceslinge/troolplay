import { createContext, useContext } from 'react'
import { useLocation } from 'react-router'

/** D'où l'on vient (#229) : « aux histoires d'Ombrelune », et l'adresse exacte. */
export type From = { back: string; path: string }

/** Le nom de la page où l'on est, posé par <Place>. */
export const PlaceContext = createContext<string | null>(null)

/** L'état qu'un lien emporte : la page d'où il part. Rien hors d'une page nommée. */
export function useFromHere(): { from: From } | undefined {
  const back = useContext(PlaceContext)
  const { pathname, search } = useLocation()
  return back ? { from: { back, path: pathname + search } } : undefined
}

/** Sur la page d'arrivée : d'où l'on vient, si on est venu par le site. */
export function useCameFrom(): From | undefined {
  const { state } = useLocation()
  return (state as { from?: From } | null)?.from
}
