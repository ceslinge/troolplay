import { apiFetch } from './client'
import type { Server } from './servers'
import type { SealChoice, SealEmblem, SealForm, SealWax } from '../lib/seal'

export type Hangout = {
  id: number
  area: string
  x: number
  y: number
  label: string | null
  habits: string | null
}

export type CharacterClass =
  | 'feca'
  | 'osamodas'
  | 'enutrof'
  | 'sram'
  | 'xelor'
  | 'ecaflip'
  | 'eniripsa'
  | 'iop'
  | 'cra'
  | 'sadida'
  | 'sacrieur'
  | 'pandawa'
  | 'roublard'
  | 'zobal'
  | 'steamer'
  | 'eliotrope'
  | 'huppermage'
  | 'ouginak'
  | 'forgelance'
  | 'bellaphone'

export type Gender = 'feminine' | 'masculine' | 'neutral'

export type Period = 'morning' | 'afternoon' | 'evening' | 'night'

/** Ce qu'une liste montre d'un personnage. */
export type CharacterSummary = {
  id: number
  server: Server | null
  name: string
  /** Son titre : « la Lame d'Astrub » (#216). */
  title: string | null
  gender: Gender
  class: CharacterClass | null
  level: number | null
  avatar: string | null
  seal_wax: SealWax | null
  seal_form: SealForm | null
  /** L'emblème gravé, ou null pour l'initiale (#169). */
  seal_emblem: SealEmblem | null
  hook: string | null
  play_days: number[]
  play_periods: Period[]
  inactive: boolean
}

/** La fiche complète : le résumé, et tout le reste. */
export type Character = CharacterSummary & {
  is_npc: boolean
  ingame_name: string | null
  appearance: string | null
  personality: string | null
  backstory: string | null
  goals: string | null
  flaws: string | null
  rumors: string | null
  ooc_note: string | null
  hangouts: Hangout[]
  inactive_note: string | null
  created_at: string
  updated_at: string
  /** Seulement pour le propriétaire (et la modération). */
  is_mine?: boolean
  /** Vrai si je l'ignore : seul moi le sais (#112). */
  ignored?: boolean
  hidden?: boolean
  /** Le pseudo de son joueur, s'il montre ses personnages ensemble et pas celui-ci à part (#201). */
  player: string | null
  /** Seulement pour le propriétaire : gardé à part de ses autres personnages. */
  apart?: boolean
  /** Pour moi seul : je le suis lui-même, ou par son joueur (#136). */
  followed: 'character' | 'player' | null
}

export async function fetchCharacter(id: string): Promise<Character | null> {
  const response = await fetch(`/api/characters/${id}`)
  if (response.status === 404) {
    return null
  }
  if (!response.ok) {
    throw new Error(`Erreur ${response.status}`)
  }
  return response.json()
}

export type DirectoryFilters = {
  /** Absent : tous les serveurs. */
  serverId?: number
  day?: number
  period?: Period
  /** Une partie du nom ou du nom en jeu. */
  q?: string
  includeInactive?: boolean
  /** Seulement ceux que je suis (#136). */
  followed?: boolean
  page: number
}

export const PAGE_SIZE = 24

export async function fetchCharacters(
  filters: DirectoryFilters,
): Promise<{ items: CharacterSummary[]; total: number }> {
  const params = new URLSearchParams({
    limit: String(PAGE_SIZE),
    offset: String((filters.page - 1) * PAGE_SIZE),
  })
  if (filters.serverId !== undefined) params.set('server_id', String(filters.serverId))
  if (filters.day) params.set('day', String(filters.day))
  if (filters.period) params.set('period', filters.period)
  if (filters.q) params.set('q', filters.q)
  if (filters.includeInactive) params.set('include_inactive', 'true')
  if (filters.followed) params.set('followed', 'true')

  const response = await fetch(`/api/characters?${params}`)
  if (!response.ok) {
    throw new Error(`Erreur ${response.status}`)
  }
  return response.json()
}

/** Ce qu'on envoie pour créer un personnage : seuls le nom et le serveur sont obligatoires. */
export type NewCharacter = {
  name: string
  title?: string
  server_id: number
  gender?: Gender
  class?: CharacterClass
  level?: number
  ingame_name?: string
  hook?: string
  appearance?: string
  personality?: string
  backstory?: string
  goals?: string
  flaws?: string
  rumors?: string
  ooc_note?: string
  play_days?: number[]
  play_periods?: Period[]
  seal_wax?: SealWax
  seal_form?: SealForm
  seal_emblem?: SealEmblem
}

export const createCharacter = (body: NewCharacter) =>
  apiFetch<Character>('/characters', { method: 'POST', body })

/** Ce qu'on envoie pour modifier : null vide un champ facultatif. */
export type CharacterChanges = {
  name?: string
  apart?: boolean
  title?: string | null
  server_id?: number
  gender?: Gender
  class?: CharacterClass | null
  level?: number | null
  ingame_name?: string | null
  hook?: string | null
  appearance?: string | null
  personality?: string | null
  backstory?: string | null
  goals?: string | null
  flaws?: string | null
  rumors?: string | null
  ooc_note?: string | null
  play_days?: number[]
  play_periods?: Period[]
  seal_wax?: SealWax | null
  seal_form?: SealForm | null
  seal_emblem?: SealEmblem | null
  /** Mettre en retrait (true, avec une raison facultative) ou faire revenir (false). */
  inactive?: boolean
  inactive_note?: string | null
}

export const updateCharacter = (id: number, body: CharacterChanges) =>
  apiFetch<Character>(`/characters/${id}`, { method: 'PATCH', body })

export type NewHangout = Omit<Hangout, 'id'>

export const replaceHangouts = (id: number, hangouts: NewHangout[]) =>
  apiFetch<Hangout[]>(`/characters/${id}/hangouts`, { method: 'PUT', body: hangouts })

export const deleteCharacter = (id: number) => apiFetch(`/characters/${id}`, { method: 'DELETE' })

/** Mes personnages, en retrait et masqués compris. */
export type MyCharacter = CharacterSummary & { hidden: boolean; is_mine: boolean }

export async function fetchMyCharacters(): Promise<MyCharacter[]> {
  const body = await apiFetch<{ items: MyCharacter[] }>('/me/characters')
  return body.items
}

/** Ranger ses personnages : tous, dans l'ordre voulu. */
export async function orderMyCharacters(ids: number[]): Promise<MyCharacter[]> {
  const body = await apiFetch<{ items: MyCharacter[] }>('/me/characters/order', { method: 'PUT', body: { ids } })
  return body.items
}

/** Pas plus de personnages par compte (le serveur le vérifie aussi). */
export const MAX_CHARACTERS = 10


/** Ignorer un personnage : il quitte mes listes, sans que personne le sache (#112). */
export const ignoreCharacter = (id: number) => apiFetch<void>(`/me/ignored/${id}`, { method: 'PUT' })

export const unignoreCharacter = (id: number) => apiFetch<void>(`/me/ignored/${id}`, { method: 'DELETE' })

export const fetchIgnored = () => apiFetch<{ items: CharacterSummary[] }>('/me/ignored').then((r) => r.items)

/** Ces noms sont-ils déjà portés sur ce serveur (#122) ? Oui ou non, jamais quelle fiche. */
/** Les noms déjà portés (oui ou non), et la fiche qui porte déjà ce sceau (#170). */
export type Namesakes = { name: boolean; ingame_name: boolean; seal: string | null }

export function fetchNamesakes(serverId: number, name: string, ingameName: string, seal: SealChoice, but?: number) {
  const params = new URLSearchParams({ server_id: String(serverId), seal_wax: seal.wax, seal_form: seal.form })
  if (seal.emblem) params.set('seal_emblem', seal.emblem)
  if (name.trim()) params.set('name', name.trim())
  if (ingameName.trim()) params.set('ingame_name', ingameName.trim())
  if (but) params.set('but', String(but))
  return apiFetch<Namesakes>(`/characters/namesakes?${params}`)
}
