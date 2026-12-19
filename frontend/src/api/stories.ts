import type { CharacterClass, CharacterSummary, Gender } from './characters'
import { apiFetch } from './client'
import type { SealEmblem, SealForm, SealWax } from '../lib/seal'
import type { Server } from './servers'

export type ContentWarning =
  | 'violence'
  | 'death'
  | 'torture'
  | 'sexual_themes'
  | 'abuse'
  | 'self_harm'
  | 'addiction'
  | 'phobia'

/** Le personnage qui signe, tel qu'une histoire le présente. */
export type StoryCharacter = {
  id: number
  name: string
  gender: Gender
  class: CharacterClass | null
  avatar: string | null
  seal_wax: SealWax | null
  seal_form: SealForm | null
  seal_emblem: SealEmblem | null
  server: Server | null
}

/** L'histoire complète. hidden n'arrive que pour son auteur et la modération. */
/** L'histoire à laquelle une autre répond (#107). */
export type ReplyTarget = {
  id: number
  title: string
  character: StoryCharacter | null
}

export type Story = {
  id: number
  /** Une histoire, ou une trace (#198) : sans titre, elle se lit aussi ici. */
  kind: 'story' | 'trace'
  title: string | null
  body: string
  character: StoryCharacter | null
  content_warnings: ContentWarning[]
  content_note: string | null
  author_note: string | null
  published: boolean
  published_at: string | null
  updated_at: string
  is_mine: boolean
  hidden?: boolean
  /** Les personnages cités que je peux voir (#130) : les autres mentions restent du texte. */
  mentions: CharacterSummary[]
  /** Pour moi seul : je la garde (#136). */
  kept: boolean
  /** Répondre par une histoire (#107) : à quoi elle répond, et ce qui lui répond. */
  reply_to: ReplyTarget | null
  open_to_replies: boolean
  replies: StorySummary[]
  /** Pour son auteur seul : les réponses qu'il a détachées. */
  detached_replies: StorySummary[]
}

export type StorySummary = {
  id: number
  title: string
  character: StoryCharacter | null
  content_warnings: ContentWarning[]
  content_note: string | null
  published_at: string | null
  reading_minutes: number
  excerpt: string | null
  /** Dans « Cité dans », pour le propriétaire du personnage cité : il a retiré ce lien, */
  link_removed: boolean
  /** ou tous ceux du personnage qui signe, présents et à venir. */
  author_blocked: boolean
  /** Elle répond à cette histoire (#107), et combien lui répondent. */
  reply_to: ReplyTarget | null
  replies: number
}

export type StoryOrder = 'newest' | 'oldest'

export type StoryFilters = {
  serverId?: number
  characterId?: number
  /** Celles qui citent ce personnage (#130). */
  mentioning?: number
  page?: number
  order?: StoryOrder
  /** Seulement celles des personnages que je suis (#136). */
  followed?: boolean
}

export const STORIES_PAGE_SIZE = 20

export type MyStorySummary = StorySummary & { updated_at: string; published: boolean; hidden: boolean }

export type StoryFields = {
  character_id: number
  title: string
  body: string
  content_warnings: ContentWarning[]
  content_note: string | null
  author_note: string | null
  /** Répondre (#107) : null retire le lien. Absent, il ne change pas. */
  reply_to_id?: number | null
  open_to_replies: boolean
}

// Les limites du serveur (docs/api.md, « Les histoires »).
export const TITLE_MAX = 120
export const BODY_MAX = 50_000
export const NOTE_MAX = 200
export const AUTHOR_NOTE_MAX = 1000
/** En dessous, on demande confirmation avant de publier : un mystère tient en une ligne, un « test » aussi. */
export const SHORT_STORY = 200
export const MAX_DRAFTS = 30

export const fetchStory = (id: number) => apiFetch<Story>(`/stories/${id}`)

/** Les histoires publiées d'un serveur, d'un personnage ou qui le citent, les plus récentes d'abord. */
export function fetchStories(
  { serverId, characterId, mentioning, page = 1, order, followed }: StoryFilters,
  pageSize = STORIES_PAGE_SIZE,
  offset = (page - 1) * pageSize,
) {
  const params = new URLSearchParams({ limit: String(pageSize), offset: String(offset) })
  if (serverId !== undefined) params.set('server_id', String(serverId))
  if (characterId !== undefined) params.set('character_id', String(characterId))
  if (mentioning !== undefined) params.set('mentioning', String(mentioning))
  if (order) params.set('order', order)
  if (followed) params.set('followed', 'true')
  return apiFetch<{ items: StorySummary[]; total: number }>(`/stories?${params}`)
}

export const fetchMyStories = () => apiFetch<{ items: MyStorySummary[] }>('/me/stories').then((r) => r.items)

export const createStory = (fields: StoryFields) => apiFetch<Story>('/stories', { method: 'POST', body: fields })

export const updateStory = (id: number, fields: Partial<StoryFields>) =>
  apiFetch<Story>(`/stories/${id}`, { method: 'PATCH', body: fields })

export const publishStory = (id: number) => apiFetch<Story>(`/stories/${id}/publish`, { method: 'POST' })

export const unpublishStory = (id: number) => apiFetch<Story>(`/stories/${id}/unpublish`, { method: 'POST' })

export const deleteStory = (id: number) => apiFetch<void>(`/stories/${id}`, { method: 'DELETE' })

/** Retirer, ou rétablir, tous les liens d'un personnage vers un des miens, présents et à venir. */
export const setAuthorBlocked = (characterId: number, authorId: number, blocked: boolean) =>
  apiFetch<void>(`/characters/${characterId}/mention-blocks/${authorId}`, { method: blocked ? 'PUT' : 'DELETE' })

/** Retirer, ou rétablir, le lien vers un de mes personnages cité dans une histoire. */
export const setMentionLink = (storyId: number, characterId: number, linked: boolean) =>
  apiFetch<void>(`/stories/${storyId}/mentions/${characterId}`, { method: linked ? 'PUT' : 'DELETE' })

/** Détacher une réponse de mon histoire (#107), ou la rattacher. */
export const detachReply = (storyId: number, replyId: number) =>
  apiFetch<void>(`/stories/${storyId}/replies/${replyId}/detached`, { method: 'PUT' })

export const reattachReply = (storyId: number, replyId: number) =>
  apiFetch<void>(`/stories/${storyId}/replies/${replyId}/detached`, { method: 'DELETE' })
