import type { CharacterSummary } from './characters'
import { apiFetch } from './client'
import type { StorySummary } from './stories'

/** Suivre un personnage, un joueur, garder une histoire (#136) : seul moi le sais. */
export type FollowedPlayer = { pseudo: string; characters: number }
export type Followed = { characters: CharacterSummary[]; players: FollowedPlayer[] }
/** De quoi marquer les cartes : les personnages suivis (un par un ou par leur joueur), les histoires gardées. */
export type Marks = { characters: number[]; stories: number[] }
export type Feed = { characters: CharacterSummary[]; stories: StorySummary[] }

const player = (pseudo: string) => `/me/followed/players/${encodeURIComponent(pseudo)}`

export const followCharacter = (id: number) => apiFetch<void>(`/me/followed/characters/${id}`, { method: 'PUT' })
export const unfollowCharacter = (id: number) => apiFetch<void>(`/me/followed/characters/${id}`, { method: 'DELETE' })
export const followPlayer = (pseudo: string) => apiFetch<void>(player(pseudo), { method: 'PUT' })
export const unfollowPlayer = (pseudo: string) => apiFetch<void>(player(pseudo), { method: 'DELETE' })
export const keepStory = (id: number) => apiFetch<void>(`/me/kept/${id}`, { method: 'PUT' })
export const unkeepStory = (id: number) => apiFetch<void>(`/me/kept/${id}`, { method: 'DELETE' })

export const fetchFollowed = () => apiFetch<Followed>('/me/followed')
export const fetchKept = () => apiFetch<{ items: StorySummary[] }>('/me/kept').then((r) => r.items)
export const fetchMarks = () => apiFetch<Marks>('/me/marks')
export const fetchFeed = () => apiFetch<Feed>('/me/feed')
