import type { Server } from './servers'
import { apiFetch } from './client'
import type { ReportReason } from './reports'

/** Ce qui se signale : une fiche, une histoire, ou un joueur pour son pseudo (#201). */
export type Target = 'character' | 'story' | 'player'
/** Ce qui se masque : un contenu, pas un joueur. */
export type ContentTarget = Exclude<Target, 'player'>
export type Decision = 'founded' | 'no_action' | 'abusive'
export type Duration = 'day' | 'week' | 'month' | 'forever'

export type Reporter = { id: number | null; reports_sent: number; founded: number; abusive: number; reporting_revoked: boolean }

export type Report = {
  id: number
  reason: ReportReason
  details: string | null
  created_at: string
  decision: Decision | null
  handled_at: string | null
  reporter: Reporter
  /** Ouvert par le site lui-même : un doublon de nom en jeu (#122). */
  automatic: boolean
  snapshot: Record<string, unknown> | null
}

export type CaseSummary = {
  target: Target
  target_id: number
  label: string
  exists: boolean
  hidden: boolean
  /** Caché par le masquage automatique, en attendant qu'un modérateur regarde. */
  auto_hidden: boolean
  open_reports: number
  total_reports: number
  reasons: Partial<Record<ReportReason, number>>
  last_reported_at: string
}

export type TeamAccount = {
  id: number
  role: 'user' | 'moderator' | 'admin'
  created_at: string
  verified: boolean
  suspended: boolean
  banned_until: string | null
  reporting_revoked: boolean
  /** Son pseudo de joueur, s'il en a un (#201) : l'équipe peut le retirer. */
  pseudo: string | null
  characters: { id: number; name: string; server: string | null; hidden: boolean }[]
  reports_received: number
  reports_sent: number
}

export type CaseDetail = CaseSummary & { owner: TeamAccount | null; reports: Report[] }

export type TeamContent = { target: ContentTarget; target_id: number; hidden: boolean; owner: TeamAccount | null; open_reports: number }

export type JournalEntry = {
  id: number
  actor_id: number | null
  action: string
  target_user_id: number | null
  target_character_id: number | null
  target_story_id: number | null
  target_server_id: number | null
  target_server_name: string | null
  detail: string | null
  reason: string
  created_at: string
}

const plural = (target: ContentTarget) => (target === 'character' ? 'characters' : 'stories')

export const fetchCases = (status: 'open' | 'closed') =>
  apiFetch<{ items: CaseSummary[]; total: number }>(`/moderation/cases?status=${status}`)

export const fetchCase = (target: Target, id: number) => apiFetch<CaseDetail>(`/moderation/cases/${target}/${id}`)

export const decide = (target: Target, id: number, decision: Decision, reason: string) =>
  apiFetch<CaseDetail>(`/moderation/cases/${target}/${id}/decide`, { method: 'POST', body: { decision, reason } })

export const fetchTeamContent = (target: ContentTarget, id: number) => apiFetch<TeamContent>(`/moderation/${plural(target)}/${id}`)

export const setHidden = (target: ContentTarget, id: number, hidden: boolean, reason: string) =>
  apiFetch<{ detail: string }>(`/moderation/${plural(target)}/${id}/${hidden ? 'hide' : 'unhide'}`, { method: 'POST', body: { reason } })

export const fetchTeamAccount = (id: number) => apiFetch<TeamAccount>(`/moderation/accounts/${id}`)

export const suspend = (id: number, duration: Duration, reason: string) =>
  apiFetch<TeamAccount>(`/moderation/accounts/${id}/suspend`, { method: 'POST', body: { duration, reason } })

export const reinstate = (id: number, reason: string) =>
  apiFetch<TeamAccount>(`/moderation/accounts/${id}/reinstate`, { method: 'POST', body: { reason } })

export const setReporting = (id: number, allowed: boolean, reason: string) =>
  apiFetch<TeamAccount>(`/moderation/accounts/${id}/reporting`, { method: 'POST', body: { allowed, reason } })

export function fetchJournal(filters: { action?: string; actorId?: number; targetUserId?: number; page?: number }) {
  const params = new URLSearchParams({ limit: '50', offset: String(((filters.page ?? 1) - 1) * 50) })
  if (filters.action) params.set('action', filters.action)
  if (filters.actorId) params.set('actor_id', String(filters.actorId))
  if (filters.targetUserId) params.set('target_user_id', String(filters.targetUserId))
  return apiFetch<{ items: JournalEntry[]; total: number }>(`/moderation/journal?${params}`)
}

export type Role = 'user' | 'moderator' | 'admin'

export type TeamMember = { id: number; role: Role; characters: string[]; suspended: boolean }

export const fetchTeam = () => apiFetch<{ items: TeamMember[] }>('/moderation/team').then((r) => r.items)

/** Par son adresse exacte, en POST : une adresse n'a rien à faire dans une URL. */
export const lookupAccount = (email: string) => apiFetch<{ id: number }>('/moderation/accounts/lookup', { method: 'POST', body: { email } })

export const changeRole = (id: number, role: Role, reason: string) =>
  apiFetch<TeamAccount>(`/moderation/accounts/${id}/role`, { method: 'POST', body: { role, reason } })

// Les serveurs, pour les admins (#81).
export type TeamServer = Server & { characters: number; stories: number }

export const fetchTeamServers = () => apiFetch<{ items: TeamServer[] }>('/moderation/servers').then((r) => r.items)

export const addServer = (game: Server['game'], name: string, reason: string) =>
  apiFetch<TeamServer>('/moderation/servers', { method: 'POST', body: { game, name, reason } })

export const renameServer = (id: number, name: string, reason: string) =>
  apiFetch<TeamServer>(`/moderation/servers/${id}`, { method: 'PATCH', body: { name, reason } })

export const setServerOpen = (id: number, open: boolean, reason: string) =>
  apiFetch<TeamServer>(`/moderation/servers/${id}/${open ? 'reopen' : 'close'}`, { method: 'POST', body: { reason } })

// Les contestations (#141).
export type Outcome = 'upheld' | 'lifted'

export type Contest = { body: string; created_at: string; answer: string | null; outcome: Outcome | null; answered_at: string | null }

/** Une décision qui me vise, sans le nom de qui l'a prise. */
export type MyDecision = {
  id: number
  action: string
  detail: string | null
  reason: string
  created_at: string
  target_character_id: number | null
  target_story_id: number | null
  target_name: string | null
  contest: Contest | null
}

export const fetchMyDecisions = () => apiFetch<{ items: MyDecision[] }>('/me/decisions').then((r) => r.items)

export const contestDecision = (id: number, body: string) =>
  apiFetch<MyDecision>(`/me/decisions/${id}/contest`, { method: 'POST', body: { body } })

export type TeamContest = Contest & {
  id: number
  contester_id: number | null
  decision: JournalEntry
  target_name: string | null
  decided_by_me: boolean
}

export const fetchContests = (status: 'open' | 'answered') =>
  apiFetch<{ items: TeamContest[]; total: number }>(`/moderation/contests?status=${status}`)

export const answerContest = (id: number, outcome: Outcome, answer: string) =>
  apiFetch<TeamContest>(`/moderation/contests/${id}/answer`, { method: 'POST', body: { outcome, answer } })

/** Retirer un pseudo de joueur déplacé (#201) : il en choisira un autre. Contestable. */
export const clearPseudo = (userId: number, reason: string) =>
  apiFetch<TeamAccount>(`/moderation/accounts/${userId}/pseudo/clear`, { method: 'POST', body: { reason } })
