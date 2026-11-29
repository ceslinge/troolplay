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
  | 'encre'

export type SealForm = 'ronde' | 'navette' | 'ecu'

export const WAXES: Record<SealWax, { label: string; color: string }> = {
  sang: { label: 'Sang', color: '#7d2a20' },
  mousse: { label: 'Mousse', color: '#3f5a3a' },
  nuit: { label: 'Nuit', color: '#2f4660' },
  prune: { label: 'Prune', color: '#5b3a5e' },
  miel: { label: 'Miel', color: '#7a5a1f' },
  ardoise: { label: 'Ardoise', color: '#40494f' },
  rouille: { label: 'Rouille', color: '#6e3b1f' },
  lagon: { label: 'Lagon', color: '#35505a' },
  or: { label: 'Or', color: '#a0782a' },
  grenat: { label: 'Grenat', color: '#8a3b54' },
  jade: { label: 'Jade', color: '#2a6b66' },
  encre: { label: 'Encre', color: '#262321' },
}

export const FORMS: Record<SealForm, { label: string }> = {
  ronde: { label: 'Ronde' },
  navette: { label: 'En navette' },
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
  if (form === 'navette') {
    const [h, w] = [s * 1.08, s * 0.68 * 1.35]
    return `M0,${-h}C${w},${-h * 0.45} ${w},${h * 0.45} 0,${h}C${-w},${h * 0.45} ${-w},${-h * 0.45} 0,${-h}Z`
  }
  const [w, h] = [s * 0.72, s * 0.84]
  return `M0,${-h}L${w},${-h}L${w},${-h * 0.05}Q${w},${h * 0.62} 0,${h}Q${-w},${h * 0.62} ${-w},${-h * 0.05}L${-w},${-h}Z`
}

/** Éclaircir (f > 0) ou assombrir (f < 0) une couleur « #rrggbb ». */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (v: number) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`
}
