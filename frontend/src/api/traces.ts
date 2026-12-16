import type { CharacterSummary } from './characters'
import { apiFetch } from './client'
import type { StoryCharacter } from './stories'

/** Une trace (#198) : un mot rapide après une scène, signé d'un personnage. */
export type Trace = {
  id: number
  body: string
  character: StoryCharacter | null
  published_at: string | null
  updated_at: string
  is_mine: boolean
  /** Les personnages cités que je peux voir : les autres mentions restent du texte. */
  mentions: CharacterSummary[]
  /** Sur la fiche d'un de mes personnages cité : j'ai retiré ce lien, ou tous ceux de l'auteur. */
  link_removed: boolean
  author_blocked: boolean
}

// La limite du serveur (docs/api.md, « Les traces »).
export const TRACE_MAX = 500

/** Sur une fiche, celles que ce personnage signe et celles qui le citent ; sinon d'un serveur, ou de tous. */
export type TraceFilters = { characterId?: number; serverId?: number }

export function fetchTraces({ characterId, serverId }: TraceFilters, limit: number, offset: number) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if (characterId !== undefined) params.set('character_id', String(characterId))
  if (serverId !== undefined) params.set('server_id', String(serverId))
  return apiFetch<{ items: Trace[]; total: number }>(`/traces?${params}`)
}

export const createTrace = (characterId: number, body: string) =>
  apiFetch<Trace>('/traces', { method: 'POST', body: { character_id: characterId, body } })

export const updateTrace = (id: number, body: string) =>
  apiFetch<Trace>(`/traces/${id}`, { method: 'PATCH', body: { body } })
