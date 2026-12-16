import { apiFetch } from './client'

export type ReportReason =
  | 'off_topic'
  | 'disrespect'
  | 'hate'
  | 'explicit'
  | 'personal_info'
  | 'impersonation'
  | 'spam'
  | 'illegal'
  | 'other'

export type ReportIn = {
  target: 'character' | 'story' | 'player'
  /** Une fiche ou une histoire, par son numéro ; un joueur, par son pseudo (#201). */
  target_id?: number
  target_pseudo?: string
  reason: ReportReason
  details?: string
}

export const DETAILS_MAX = 1000

export const sendReport = (report: ReportIn) => apiFetch<{ detail: string }>('/reports', { method: 'POST', body: report })
