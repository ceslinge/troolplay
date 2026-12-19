import type { ReactNode } from 'react'
import type { Character, CharacterChanges, CharacterSummary, CharacterClass, Gender, Namesakes, NewCharacter, Period } from '../api/characters'
import type { Server } from '../api/servers'
import Chips, { type ChipOption } from '../components/Chips'
import Field from '../components/Field'
import fieldStyles from '../components/Field.module.css'
import Menu, { type MenuOption } from '../components/Menu'
import MultiChips from '../components/MultiChips'
import Seal from '../components/Seal'
import { CLASS_LABELS } from '../lib/classes'
import { DAY_OPTIONS, PERIOD_OPTIONS } from '../lib/schedule'
import { FIELD_TEXTS, STORY_FIELDS, type StoryField } from './characterFields'
import { serverOptions } from '../lib/games'
import { FORMS, OTHER_EMBLEMS, type OtherEmblem, type SealEmblem, type SealForm, sealOf, type SealWax, WAXES } from '../lib/seal'
import { CHARACTER_DRAFT_KEY, forget, readStored, store } from '../lib/storage'
import styles from './CreateCharacterPage.module.css'

/** Ce que partagent la création et la modification d'une fiche. */

export type Draft = Record<StoryField | 'ooc_note' | 'name' | 'title' | 'ingame_name' | 'level' | 'server_id', string> & {
  gender: Gender
  class: CharacterClass | ''
  play_days: number[]
  play_periods: Period[]
  /** Vides tant qu'on n'a rien choisi : le sceau est alors tiré du nom. */
  seal_wax: SealWax | ''
  seal_form: SealForm | ''
  /** Vide : le sceau porte l'initiale. */
  seal_emblem: SealEmblem | ''
}

/** Les morceaux du formulaire : un par champ, sauf le sceau, qui choisit cire et forme d'un bloc. */
export type FormPart = Exclude<keyof Draft, 'seal_wax' | 'seal_form' | 'seal_emblem'> | 'seal'

const EMPTY: Draft = {
  name: '',
  server_id: '',
  gender: 'neutral',
  class: '',
  level: '',
  title: '',
  ingame_name: '',
  hook: '',
  appearance: '',
  personality: '',
  backstory: '',
  goals: '',
  flaws: '',
  rumors: '',
  ooc_note: '',
  play_days: [],
  play_periods: [],
  seal_wax: '',
  seal_form: '',
  seal_emblem: '',
}

const WAX_OPTIONS: ChipOption<SealWax>[] = Object.entries(WAXES).map(([value, wax]) => ({
  value: value as SealWax,
  label: wax.label,
  color: wax.color,
}))

const FORM_OPTIONS: ChipOption<SealForm>[] = Object.entries(FORMS).map(([value, form]) => ({ value: value as SealForm, label: form.label }))

/** Le sceau tel qu'il sera : choisi, ou tiré du nom en cours de saisie. */
export const sealOfDraft = (draft: Draft) =>
  sealOf({
    name: draft.name.trim(),
    seal_wax: draft.seal_wax || null,
    seal_form: draft.seal_form || null,
    seal_emblem: draft.seal_emblem || null,
  })

/** La fiche en cours, telle que sa carte la montrera sur le panneau. */
export function summaryOfDraft(draft: Draft, server: Server | undefined, id = 0): CharacterSummary {
  return {
    id,
    server: server ?? null,
    name: draft.name.trim(),
    title: draft.title.trim() || null,
    gender: draft.gender,
    class: draft.class || null,
    level: draft.level ? Number(draft.level) : null,
    avatar: null,
    seal_wax: draft.seal_wax || null,
    seal_form: draft.seal_form || null,
    seal_emblem: draft.seal_emblem || null,
    hook: draft.hook.trim() || null,
    play_days: draft.play_days,
    play_periods: draft.play_periods,
    inactive: false,
  }
}

/** Ce qu'on grave : l'initiale, l'emblème de sa classe en tête, les autres emblèmes par groupe, puis les autres classes. */
function emblemOptions(own: CharacterClass | ''): MenuOption<SealEmblem | ''>[] {
  const others = (Object.keys(CLASS_LABELS) as CharacterClass[])
    .filter((c) => c !== own)
    .sort((a, b) => CLASS_LABELS[a].localeCompare(CLASS_LABELS[b], 'fr'))
  return [
    { value: '', label: 'Son initiale' },
    ...(own ? [{ value: own, label: CLASS_LABELS[own], group: 'Sa classe' }] : []),
    ...Object.entries(OTHER_EMBLEMS).map(([value, emblem]) => ({ value: value as OtherEmblem, label: emblem.label, group: emblem.group })),
    ...others.map((c) => ({ value: c, label: CLASS_LABELS[c], group: own ? 'Les autres classes' : 'Les classes' })),
  ]
}

const GENDERS: ChipOption<Gender>[] = [
  { value: 'feminine', label: 'Féminin' },
  { value: 'masculine', label: 'Masculin' },
  { value: 'neutral', label: 'Neutre' },
]

// « On ne perd jamais un texte » : le brouillon vit dans le navigateur jusqu'à l'envoi.
export function loadDraft(): Draft {
  try {
    const saved = readStored(CHARACTER_DRAFT_KEY)
    return saved ? { ...EMPTY, ...JSON.parse(saved) } : EMPTY
  } catch {
    return EMPTY
  }
}

/** Le nom de la fiche commencée sur cet appareil sans être épinglée, ou null. */
export function pendingDraftName(): string | null {
  return loadDraft().name.trim() || null
}

export function hasPendingDraft(): boolean {
  return pendingDraftName() !== null
}

export const saveDraft = (draft: Draft) => store(CHARACTER_DRAFT_KEY, JSON.stringify(draft))

export const dropDraft = () => forget(CHARACTER_DRAFT_KEY)

/** Ce qu'on envoie pour créer : les champs vides restent de côté. */
export function toCreateRequest(draft: Draft): NewCharacter {
  // Le sceau part toujours : tiré du nom à la création, il ne changera plus si le nom change.
  const seal = sealOfDraft(draft)
  const body: NewCharacter = {
    name: draft.name.trim(),
    server_id: Number(draft.server_id),
    gender: draft.gender,
    seal_wax: seal.wax,
    seal_form: seal.form,
  }
  if (seal.emblem) body.seal_emblem = seal.emblem
  if (draft.class) body.class = draft.class
  if (draft.level) body.level = Number(draft.level)
  if (draft.play_days.length) body.play_days = draft.play_days
  if (draft.play_periods.length) body.play_periods = draft.play_periods
  for (const key of ['title', 'ingame_name', 'ooc_note', ...STORY_FIELDS] as const) {
    const text = draft[key].trim()
    if (text) body[key] = text
  }
  return body
}

/** Ce qu'on envoie pour modifier : tout, et null pour ce qui a été vidé. */
export function toUpdateRequest(draft: Draft): CharacterChanges {
  const text = (value: string) => value.trim() || null
  const seal = sealOfDraft(draft)
  return {
    name: draft.name.trim(),
    seal_wax: seal.wax,
    seal_form: seal.form,
    seal_emblem: seal.emblem,
    gender: draft.gender,
    class: draft.class || null,
    level: draft.level ? Number(draft.level) : null,
    play_days: draft.play_days,
    play_periods: draft.play_periods,
    title: text(draft.title),
    ingame_name: text(draft.ingame_name),
    ooc_note: text(draft.ooc_note),
    ...Object.fromEntries(STORY_FIELDS.map((key) => [key, text(draft[key])])),
  }
}

/** Le brouillon de départ, quand on modifie une fiche existante. */
export function fromCharacter(c: Character): Draft {
  const text = (value: string | null) => value ?? ''
  return {
    name: c.name,
    server_id: c.server ? String(c.server.id) : '',
    gender: c.gender,
    class: c.class ?? '',
    level: c.level ? String(c.level) : '',
    title: text(c.title),
    ingame_name: text(c.ingame_name),
    ooc_note: text(c.ooc_note),
    play_days: c.play_days,
    play_periods: c.play_periods,
    seal_wax: c.seal_wax ?? '',
    seal_form: c.seal_form ?? '',
    seal_emblem: c.seal_emblem ?? '',
    hook: text(c.hook),
    appearance: text(c.appearance),
    personality: text(c.personality),
    backstory: text(c.backstory),
    goals: text(c.goals),
    flaws: text(c.flaws),
    rumors: text(c.rumors),
  }
}

/** Applique un changement, avec ses règles : une classe absente du nouveau serveur redevient un mystère. */
export function withChange<K extends keyof Draft>(draft: Draft, key: K, value: Draft[K], servers: Server[]): Draft {
  const next = { ...draft, [key]: value }
  if (key === 'server_id') {
    const chosen = servers.find((s) => String(s.id) === value)
    if (next.class && chosen && !chosen.classes.includes(next.class)) next.class = ''
  }
  return next
}

export type Mode = 'guided' | 'free'

// Le nom RP se partage, comme en jeu ; le nom en jeu, non : l'équipe vérifiera (#122).
const NAME_TAKEN = 'Une autre fiche porte déjà ce nom sur ce serveur. C’est permis, comme en jeu.'
const INGAME_TAKEN =
  'Ce nom en jeu est déjà sur une autre fiche de ce serveur. Ta fiche sera enregistrée ; si c’est ton personnage, signale l’autre fiche : l’équipe vérifiera en jeu.'

type PartsProps = {
  draft: Draft
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void
  errors: Record<string, string>
  /** Les noms déjà portés sur le serveur, pendant la saisie (#122). */
  namesakes?: Namesakes
  servers: Server[]
  server: Server | undefined
  mode: Mode
}

/** Chaque morceau du formulaire n'est écrit qu'une fois, et sert aux deux pages et aux deux modes. */
export function formParts({ draft, set, errors, servers, server, mode, namesakes }: PartsProps): Record<FormPart, ReactNode> {
  const seal = sealOfDraft(draft)
  return {
    name: (
      <Field label="Nom du personnage" name="name" value={draft.name} onChange={(v) => set('name', v)} required maxLength={40} hint="Tel que les autres l'appelleront." warning={namesakes?.name ? NAME_TAKEN : undefined} error={errors.name} />
    ),
    title: (
      <Field label="Son titre" name="title" value={draft.title} onChange={(v) => set('title', v)} maxLength={60} hint="Facultatif : la Lame d'Astrub, l'Ombre de Bonta…" error={errors.title} />
    ),
    server_id: (
      // Pas d'option « aucun serveur » : avant le premier choix, le bouton invite simplement à choisir.
      <Menu
        label="Serveur"
        value={draft.server_id}
        options={serverOptions(servers, (s) => String(s.id))}
        onChange={(v) => set('server_id', v)}
        placeholder="Choisir un serveur"
        error={errors.server_id}
      />
    ),
    gender: (
      <div className={styles.stack}>
        <Chips legend="Accords du site" options={GENDERS} value={draft.gender} onChange={(v) => set('gender', v ?? 'neutral')} />
        <p className={styles.hint}>Sert seulement à accorder les textes du site.</p>
      </div>
    ),
    class: (
      <Menu<CharacterClass | ''>
        label="Classe"
        value={draft.class}
        options={[{ value: '', label: 'Un mystère' }, ...(server?.classes ?? []).map((c) => ({ value: c, label: CLASS_LABELS[c] }))]}
        onChange={(v) => set('class', v)}
        error={errors.class}
      />
    ),
    level: (
      <Field
        label="Niveau"
        name="level"
        value={draft.level}
        onChange={(v) => set('level', v.replace(/\D/g, ''))}
        maxLength={5}
        hint="Facultatif. Jusqu'à 99 999, niveaux Oméga compris."
        error={errors.level}
      />
    ),
    ingame_name: (
      <Field label="Nom en jeu" name="ingame_name" value={draft.ingame_name} onChange={(v) => set('ingame_name', v)} maxLength={40} hint="Pour le retrouver : les autres pourront le copier." warning={namesakes?.ingame_name ? INGAME_TAKEN : undefined} error={errors.ingame_name} />
    ),
    seal: (
      <div className={styles.sealPicker}>
        <Seal character={{ name: draft.name.trim(), seal_wax: seal.wax, seal_form: seal.form, seal_emblem: seal.emblem }} size="xl" />
        <div className={styles.stack}>
          <Chips legend="La cire" options={WAX_OPTIONS} value={seal.wax} onChange={(v) => v && set('seal_wax', v)} />
          <Chips legend="La forme" options={FORM_OPTIONS} value={seal.form} onChange={(v) => v && set('seal_form', v)} />
          <Menu<SealEmblem | ''> label="Gravé dans la cire" value={draft.seal_emblem} options={emblemOptions(draft.class)} onChange={(v) => set('seal_emblem', v)} />
          <p className={styles.hint}>Il signe ses histoires et le représente partout. Le bord de la cire vient de son nom : aucun autre n'a le même.</p>
          {namesakes?.seal && (
            <p className={fieldStyles.warning} role="status">
              {namesakes.seal} porte déjà ce sceau sur ce serveur : même cire, même forme, même motif. C’est permis, mais une autre cire ou une autre forme te distinguerait mieux.
            </p>
          )}
        </div>
      </div>
    ),
    play_days: <MultiChips legend="Joue plutôt le" options={DAY_OPTIONS} value={draft.play_days} onChange={(v) => set('play_days', v)} />,
    play_periods: <MultiChips legend="Plutôt" options={PERIOD_OPTIONS} value={draft.play_periods} onChange={(v) => set('play_periods', v)} />,
    ...Object.fromEntries(
      (['ooc_note', ...STORY_FIELDS] as const).map((key) => {
        const text = FIELD_TEXTS[key]
        return [
          key,
          <Field
            key={key}
            label={mode === 'guided' ? text.question(draft.gender) : text.label}
            name={key}
            value={draft[key]}
            onChange={(v) => set(key, v)}
            rows={text.rows}
            maxLength={text.maxLength}
            hint={text.hint}
            error={errors[key]}
          />,
        ]
      }),
    ),
  } as Record<FormPart, ReactNode>
}

/** Les parties d'une fiche, à la création comme à la modification. */
export const FORM_GROUPS: { title: string; fields: FormPart[] }[] = [
  { title: 'Qui est-ce ?', fields: ['name', 'title', 'server_id', 'gender'] },
  { title: 'En jeu', fields: ['class', 'level', 'ingame_name', 'play_days', 'play_periods'] },
  // Après la classe : son emblème se propose en premier.
  { title: 'Son sceau', fields: ['seal'] },
  { title: 'Son histoire', fields: [...STORY_FIELDS] },
  { title: 'Hors RP', fields: ['ooc_note'] },
]
