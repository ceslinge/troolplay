import { ApiError, apiFetch } from './client'

export type Me = {
  email: string
  role: 'user' | 'moderator' | 'admin'
  created_at: string
  /** Pour montrer les bons boutons. Le serveur revérifie toujours : ce n'est pas une protection. */
  capabilities: Capability[]
  /** L'adresse est confirmée. Sinon : ses fiches seulement, que lui seul voit (#200). */
  verified: boolean
  /** Suspendu : le site ne montre que la décision et de quoi la contester (#141). */
  suspended: boolean
  /** null : définitivement, ou pas suspendu. */
  suspended_until: string | null
  /** « Montrer mes personnages ensemble », et le pseudo de sa page de joueur (#201). */
  show_together: boolean
  pseudo: string | null
}

/** Les capacités de backend/accounts/roles.py. */
export type Capability =
  | 'see_hidden'
  | 'see_owner'
  | 'moderate'
  | 'ban'
  | 'delete_any'
  | 'manage_npcs'
  | 'manage_servers'
  | 'manage_roles'

type Message = { detail: string }

/** La personne connectée, ou null. */
export async function fetchMe(): Promise<Me | null> {
  try {
    return await apiFetch<Me>('/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null
    }
    throw error
  }
}

/** Crée le compte et connecte tout de suite (#200) ; l'adresse se confirme ensuite. */
export const signUp = (body: { email: string; password: string; accept_rules: boolean; age_confirmed: boolean }) =>
  apiFetch('/accounts', { method: 'POST', body })

export const verifyEmail = (token: string) => apiFetch('/accounts/verify', { method: 'POST', body: { token } })

/** Ce qu'un lien de confirmation confirmerait : quelqu'un a pu s'inscrire avec l'adresse d'un autre. */
export type VerifyPreview = { email: string; created_at: string; characters: string[] }

export const checkVerification = (token: string) =>
  apiFetch<VerifyPreview>('/accounts/verify/check', { method: 'POST', body: { token } })

/** « Ce n'est pas moi » : le compte créé avec cette adresse s'efface, ses fiches avec. */
export const refuseVerification = (token: string) =>
  apiFetch('/accounts/verify/refuse', { method: 'POST', body: { token } })

export const resendVerification = (email: string) =>
  apiFetch<Message>('/accounts/verify/resend', { method: 'POST', body: { email } })

export const logIn = (body: { email: string; password: string }) => apiFetch('/session', { method: 'POST', body })

export const logOut = () => apiFetch('/session', { method: 'DELETE' })

export const forgotPassword = (email: string) =>
  apiFetch<Message>('/password/forgot', { method: 'POST', body: { email } })

/** earlier_characters : une adresse jamais confirmée, reprise ; les fiches déjà là, à vérifier. */
export const resetPassword = (body: { token: string; password: string }) =>
  apiFetch<{ earlier_characters: string[] }>('/password/reset', { method: 'POST', body })

export const changePassword = (body: { current_password: string; new_password: string }) =>
  apiFetch('/me/password', { method: 'PATCH', body })

export const deleteAccount = (password: string) => apiFetch('/me', { method: 'DELETE', body: { password } })

/** Montrer ses personnages ensemble (#201) : un pseudo est demandé pour cocher la case. */
export const updatePlayer = (body: { show_together: boolean; pseudo?: string }) =>
  apiFetch<{ show_together: boolean; pseudo: string | null }>('/me/player', { method: 'PATCH', body })
