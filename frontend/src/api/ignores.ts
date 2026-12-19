import type { CharacterSummary } from './characters'
import { apiFetch } from './client'

/**
 * Ignorer un personnage (#112), ou un joueur qui montre ses personnages ensemble (#241) : ils
 * quittent mes listes, sans que personne le sache.
 */
export type Ignored = { characters: CharacterSummary[]; players: { pseudo: string }[] }

const character = (id: number) => `/me/ignored/characters/${id}`
const player = (pseudo: string) => `/me/ignored/players/${encodeURIComponent(pseudo)}`

export const ignoreCharacter = (id: number) => apiFetch<void>(character(id), { method: 'PUT' })
export const unignoreCharacter = (id: number) => apiFetch<void>(character(id), { method: 'DELETE' })
export const ignorePlayer = (pseudo: string) => apiFetch<void>(player(pseudo), { method: 'PUT' })
export const unignorePlayer = (pseudo: string) => apiFetch<void>(player(pseudo), { method: 'DELETE' })
export const fetchIgnored = () => apiFetch<Ignored>('/me/ignored')
