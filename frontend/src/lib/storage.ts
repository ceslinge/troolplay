// Ce que le site garde dans le navigateur. Toutes les clés sont ici : rien n'est oublié à la déconnexion.

export const CHARACTER_DRAFT_KEY = 'troolplay:brouillon-personnage'
export const ACTIVE_CHARACTER_KEY = 'troolplay:personnage-actif'
export const HOME_SERVER_KEY = 'troolplay:serveur-accueil'
/** Le dernier choix du menu de la communauté : un serveur, ou « tous ». */
export const COMMUNITY_SERVER_KEY = 'troolplay:serveur-communaute'
/** L'ancienne visite de l'accueil (#136), remplacée par SEEN_KEY et SINCE_KEY (#229) : on l'efface. */
export const LEGACY_HOME_SEEN_KEY = 'troolplay:accueil-vu'
/** « Nouveau » (#229) : la dernière fois qu'on a ouvert le site, depuis quand ce qui paraît est nouveau, */
export const SEEN_KEY = 'troolplay:vu'
export const SINCE_KEY = 'troolplay:nouveau-depuis'
/** et les histoires déjà ouvertes, dont le ruban s'est décollé. */
export const OPENED_STORIES_KEY = 'troolplay:histoires-ouvertes'
const STORY_BACKUP_PREFIX = 'troolplay:histoire:'
/** Le défilement de chaque page visitée dans cet onglet, pour y revenir (#229). */
export const SCROLL_KEY = 'troolplay:defilement'

/** La copie de secours d'une histoire, ou d'une nouvelle histoire pas encore enregistrée. */
export const storyBackupKey = (id: number | null) => `${STORY_BACKUP_PREFIX}${id ?? 'nouvelle'}`

// Navigation privée, stockage bloqué ou plein : le site marche quand même, il retient juste moins.

export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Le choix vaut pour cette visite seulement.
  }
}

export function forget(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Rien à effacer.
  }
}

/** À la déconnexion : la personne qui prend l'appareil ensuite ne retrouve rien de ce qu'on écrivait,
 * ni ce qu'on a lu. */
export function clearLocalDrafts() {
  try {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
    for (const key of keys) {
      if (
        key === CHARACTER_DRAFT_KEY ||
        key === ACTIVE_CHARACTER_KEY ||
        key === OPENED_STORIES_KEY ||
        key?.startsWith(STORY_BACKUP_PREFIX)
      ) {
        localStorage.removeItem(key)
      }
    }
  } catch {
    // Stockage inaccessible : il n'y avait rien à effacer.
  }
}

/** Ce qui ne vaut que pour cet onglet, oublié à sa fermeture. */
export function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

export function storeSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // Le retour arrivera en haut de la page, voilà tout.
  }
}
