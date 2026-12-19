import type { CharacterSummary } from './characters'
import { apiFetch } from './client'

/** La page d'un joueur qui montre ses personnages ensemble (#201). */
export type Player = {
  pseudo: string
  characters: CharacterSummary[]
  /** Pour moi seul : je le suis (#136), je l'ignore (#241). */
  followed: boolean
  ignored: boolean
}

export const fetchPlayer = (pseudo: string) => apiFetch<Player>(`/players/${encodeURIComponent(pseudo)}`)

/** L'adresse de sa page : le pseudo tel quel, le serveur le retrouve sans majuscules ni accents. */
export const playerPath = (pseudo: string) => `/joueurs/${encodeURIComponent(pseudo)}`
