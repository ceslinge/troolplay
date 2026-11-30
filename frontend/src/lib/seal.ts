import type { CharacterClass } from '../api/characters'
import { hashString } from './hash'

/**
 * Le sceau d'un personnage (#93) : une cire, une forme, et une coulée tirée du nom.
 * Les cires et les formes existent aussi côté API (backend/characters/seals.py) :
 * backend/tests/test_seal_choices.py vérifie que les deux listes disent la même chose.
 */

export type SealWax =
  | 'sang'
  | 'mousse'
  | 'nuit'
  | 'prune'
  | 'miel'
  | 'ardoise'
  | 'rouille'
  | 'lagon'
  | 'or'
  | 'grenat'
  | 'jade'
  | 'ivoire'

export type SealForm = 'ronde' | 'losange' | 'ecu'

export const WAXES: Record<SealWax, { label: string; color: string }> = {
  sang: { label: 'Sang', color: '#b0302a' },
  mousse: { label: 'Mousse', color: '#557d45' },
  nuit: { label: 'Nuit', color: '#33609a' },
  prune: { label: 'Prune', color: '#7d4a86' },
  miel: { label: 'Miel', color: '#a86f22' },
  ardoise: { label: 'Ardoise', color: '#5f6e78' },
  rouille: { label: 'Rouille', color: '#b0582c' },
  lagon: { label: 'Lagon', color: '#2e7f92' },
  or: { label: 'Or', color: '#d0a23f' },
  grenat: { label: 'Grenat', color: '#ab3d66' },
  jade: { label: 'Jade', color: '#2e9081' },
  ivoire: { label: 'Ivoire', color: '#e3d7bd' },
}

export const FORMS: Record<SealForm, { label: string }> = {
  ronde: { label: 'Ronde' },
  losange: { label: 'En losange' },
  ecu: { label: 'En écu' },
}

/** Ce qu'il faut pour dessiner un sceau : un personnage, une histoire signée, ou le formulaire en cours. */
export type SealOwner = {
  name: string
  seal_wax: SealWax | null
  seal_form: SealForm | null
  seal_emblem: SealEmblem | null
}

/** Les emblèmes qui ne sont pas ceux d'une classe (#169). */
export type OtherEmblem =
  | 'amakna'
  | 'bonta'
  | 'brakmar'
  | 'sufokia'
  | 'kama'
  | 'dofus'
  | 'eau'
  | 'feu'
  | 'air'
  | 'terre'
  | 'trool'
  | 'tofu'
  | 'arakne'
  | 'dragoeuf'

/** Dans l'ordre de la liste, groupe par groupe. */
export const OTHER_EMBLEMS: Record<OtherEmblem, { label: string; group: string }> = {
  amakna: { label: 'Amakna', group: 'Nations et symboles' },
  bonta: { label: 'Bonta', group: 'Nations et symboles' },
  brakmar: { label: 'Brâkmar', group: 'Nations et symboles' },
  sufokia: { label: 'Sufokia', group: 'Nations et symboles' },
  kama: { label: 'Kama', group: 'Nations et symboles' },
  dofus: { label: 'Dofus', group: 'Nations et symboles' },
  eau: { label: 'Eau', group: 'Éléments' },
  feu: { label: 'Feu', group: 'Éléments' },
  air: { label: 'Air', group: 'Éléments' },
  terre: { label: 'Terre', group: 'Éléments' },
  trool: { label: 'Trool', group: 'Créatures' },
  tofu: { label: 'Tofu', group: 'Créatures' },
  arakne: { label: 'Arakne', group: 'Créatures' },
  dragoeuf: { label: 'Dragœuf', group: 'Créatures' },
}

/** Ce qu'on peut graver : l'emblème d'une classe, ou l'un des autres. */
export type SealEmblem = CharacterClass | OtherEmblem

/** L'image d'un emblème : une silhouette blanche, servie par le site (frontend/public/emblemes). */
export const emblemUrl = (emblem: SealEmblem) => `/emblemes/${emblem}.png`

const WAX_KEYS = Object.keys(WAXES) as SealWax[]
const FORM_KEYS = Object.keys(FORMS) as SealForm[]

/** Le sceau tel qu'il se voit : sa cire, sa forme, et son emblème (null : l'initiale). */
export type SealChoice = { wax: SealWax; form: SealForm; emblem: SealEmblem | null }

/** La cire et la forme choisies, ou, à défaut, tirées du nom : chacun a un sceau à lui sans rien choisir. */
export function sealOf(owner: SealOwner): SealChoice {
  const hash = hashString(owner.name)
  return {
    wax: owner.seal_wax ?? WAX_KEYS[hash % WAX_KEYS.length],
    form: owner.seal_form ?? FORM_KEYS[Math.floor(hash / WAX_KEYS.length) % FORM_KEYS.length],
    emblem: owner.seal_emblem,
  }
}

/** Un tirage pseudo-aléatoire, toujours le même pour une même graine (mulberry32). */
function random(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round = (n: number) => Math.round(n * 10) / 10

/** Une courbe lisse et fermée qui passe par tous les points (Catmull-Rom). */
function closedCurve(points: [number, number][]): string {
  const n = points.length
  let d = `M${round(points[0][0])},${round(points[0][1])}`
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [points[(i - 1 + n) % n], points[i], points[(i + 1) % n], points[(i + 2) % n]]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${round(c1[0])},${round(c1[1])} ${round(c2[0])},${round(c2[1])} ${round(p2[0])},${round(p2[1])}`
  }
  return `${d}Z`
}

/**
 * Le bord de la cire écrasée, de rayon r autour de (0, 0) : jamais rond, avec une à trois bavures.
 * Tiré du nom : le même nom donne toujours la même coulée.
 */
export function coulee(name: string, r: number): string {
  const next = random(hashString(name))
  const phases = [next() * 2 * Math.PI, next() * 2 * Math.PI, next() * 2 * Math.PI]
  const drips = Array.from({ length: 1 + Math.floor(next() * 3) }, () => ({
    at: next() * 2 * Math.PI,
    height: 0.06 + next() * 0.1,
    width: 0.18 + next() * 0.2,
  }))
  const points: [number, number][] = []
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 2 * Math.PI
    let k =
      1 + 0.03 * Math.sin(3 * a + phases[0]) + 0.022 * Math.sin(5 * a + phases[1]) + 0.012 * Math.sin(11 * a + phases[2])
    for (const drip of drips) {
      const d = Math.atan2(Math.sin(a - drip.at), Math.cos(a - drip.at))
      k += drip.height * Math.exp(-(d * d) / (2 * drip.width * drip.width))
    }
    points.push([r * k * Math.cos(a), r * k * Math.sin(a)])
  }
  return closedCurve(points)
}

/** Le contour de la matrice pressée dans la cire, de demi-hauteur s autour de (0, 0). */
export function matrix(form: SealForm, s: number): string {
  if (form === 'ronde') return `M0,${-s}A${s},${s} 0 1 1 0,${s}A${s},${s} 0 1 1 0,${-s}Z`
  if (form === 'losange') {
    const [w, h] = [s * 0.82, s * 1.04]
    return `M0,${-h}L${w},0L0,${h}L${-w},0Z`
  }
  const [w, h] = [s * 0.72, s * 0.84]
  return `M0,${-h}L${w},${-h}L${w},${-h * 0.05}Q${w},${h * 0.62} 0,${h}Q${-w},${h * 0.62} ${-w},${-h * 0.05}L${-w},${-h}Z`
}

/**
 * Le « t » du logo, en IM Fell English (SIL Open Font License), dans une boîte de 100 de côté
 * centrée sur (49, 51) : le même tracé que frontend/public/favicon.svg. Il signe le sceau de l'équipe (#171).
 */
export const TEAM_LETTER =
  'M39.2 59.1 38.9 53.7 39.2 48.1V46.5Q39.3 46.3 39.4 45.9Q39.5 45.5 39.5 45.2Q39.5 43.7 39 42.1Q38.5 40.4 38.2 38.9Q37.7 38.5 36.7 38.3Q35.7 38.2 34.8 37.9Q33.8 37.7 33.1 37.2Q32.4 36.7 32.4 35.7Q32.4 34.6 33.1 34Q33.9 33.5 34.9 33.1Q35.9 32.7 37 32.3Q38.1 32 38.8 31.4Q39.5 30.8 40.4 29.9Q41.2 29.1 41.6 28.6Q42 27.7 42.8 26.5Q43.5 25.2 44.3 24Q45.2 22.8 46.2 21.9Q47.1 21 48.1 21Q48.7 21 49.1 21.3Q49.5 21.7 49.8 22.2Q50 22.7 50.1 23.3Q50.2 23.9 50.3 24.4V30.6L50.6 31H53.1Q54.4 31 55.5 30.8Q56.7 30.6 57.6 30.4Q58.6 30.2 59.6 30Q60.5 29.8 61.6 29.8Q63.1 29.8 64.1 30.9Q65.1 32 65.1 33.6Q65.1 34.8 64.7 35.6Q64.3 36.4 63.6 36.9Q62.8 37.4 61.8 37.6Q60.8 37.8 59.5 37.8L56 37.5L53.3 37.8L50.8 37.5Q50 37.5 49.4 38.2Q48.8 38.8 48.8 39.4L49.3 43.4Q49.3 44.2 49.1 44.9Q48.8 45.6 48.6 46.3Q48.3 47 48.1 47.8Q47.9 48.5 47.9 49.3V50.3L48.4 56.5Q48.2 56.8 48.2 57.1Q48.1 57.4 48.1 57.9Q48.1 58.3 48.3 58.6Q48.4 58.9 48.4 59.2Q48.5 60.8 48.5 62.3Q48.5 63.6 48.4 64.8Q48.3 66.1 48.1 67.3Q48.1 67.4 48.3 67.6Q48.5 67.8 48.7 68.1Q48.8 68.4 49 68.7Q49.2 69 49.3 69.1Q49.7 69.7 50.2 70Q50.8 70.3 51.3 70.6Q51.9 70.8 52.5 71.1Q53.1 71.4 53.7 71.9H55.7Q57 71.9 58.1 71.6Q59.2 71.4 60.3 71.1Q61.3 70.8 62.3 70.5Q63.3 70.2 64.4 70.2Q65 70.2 65.3 70.9Q65.6 71.5 65.6 72.1Q65.6 72.4 65.6 72.6Q65.6 72.8 65.5 73Q65.4 73.1 65.2 73.3Q65 73.6 64.7 73.9L64 75Q63.8 75.1 63.5 75.5Q63.1 76 62.7 76.5Q62.3 77 61.8 77.4Q61.4 77.9 61.2 78.1Q60.7 78.7 59.6 79.2Q58.5 79.8 57.3 80.2Q56.2 80.6 55.1 80.8Q54 81 53.3 81L46.5 79.6Q45.6 79.3 44.5 78.8Q43.3 78.3 42.3 77.5Q41.2 76.8 40.5 75.9Q39.7 75 39.5 73.9V70.2Q39.2 68.4 38.9 66.8Q38.5 65.2 38.5 63.4Z'

/** Éclaircir (f > 0) ou assombrir (f < 0) une couleur « #rrggbb ». */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (v: number) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`
}
