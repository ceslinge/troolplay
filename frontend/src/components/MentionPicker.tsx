import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { type KeyboardEvent, type RefObject, useId, useState } from 'react'
import { type CharacterSummary, fetchCharacters } from '../api/characters'
import { caretPosition } from '../lib/caret'
import { CLASS_LABELS } from '../lib/classes'
import { mentionOf } from '../lib/mentions'
import Seal from './Seal'
import styles from './MentionPicker.module.css'

// « @ », puis le début d'un nom, juste avant le curseur : après une espace, une ponctuation ou en début de texte.
const TYPING = /(?:^|[\s(«"'])@([^\s@[\]()]{0,30})$/
const SHOWN = 6

/** Une mention en cours : où commence le @, ce qu'on a tapé après, et où poser la liste. */
type Typing = { start: number; query: string; top: number; left: number }

type Options = {
  field: RefObject<HTMLTextAreaElement | null>
  /** Le serveur de celui qui signe : on ne cite que ceux qu'on peut croiser. */
  serverId: number | undefined
  /** Celui qui signe ne se cite pas lui-même. */
  exclude?: number
  /** Remplace le texte, et place le curseur juste après la mention. */
  onInsert: (text: string, caret: number) => void
}

/**
 * Citer un personnage en tapant @ (#130) : une liste propose ceux du même serveur, au clavier
 * (flèches, Entrée ou Tab, Échap) comme à la souris. Le champ garde la main : on continue
 * d'écrire, la liste suit.
 */
export function useMentionPicker({ field, serverId, exclude, onInsert }: Options) {
  const id = useId()
  const [typing, setTyping] = useState<Typing | null>(null)
  const [active, setActive] = useState(0)

  const found = useQuery({
    queryKey: ['mention', serverId, typing?.query ?? ''],
    queryFn: () => fetchCharacters({ serverId, q: typing?.query || undefined, page: 1 }),
    enabled: typing !== null && serverId !== undefined,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
  const choices: CharacterSummary[] =
    typing === null ? [] : (found.data?.items ?? []).filter((c) => c.id !== exclude).slice(0, SHOWN)
  const open = choices.length > 0

  /** À chaque frappe ou déplacement du curseur : est-on en train d'écrire une mention ? */
  function track() {
    const el = field.current
    if (!el || el.selectionStart !== el.selectionEnd) return setTyping(null)
    const match = TYPING.exec(el.value.slice(0, el.selectionStart))
    if (!match) return setTyping(null)
    const start = el.selectionStart - match[1].length - 1
    // Sous le @, comme dans une messagerie ; sans déborder à droite du champ.
    const at = caretPosition(el, start)
    const next = {
      start,
      query: match[1],
      top: el.offsetTop + at.top + at.height,
      left: el.offsetLeft + Math.min(at.left, Math.max(0, el.clientWidth - 280)),
    }
    if (next.query !== typing?.query || next.start !== typing?.start) setActive(0)
    setTyping(next)
  }

  function choose(character: CharacterSummary) {
    const el = field.current
    if (!el || !typing) return
    const token = `${mentionOf(character)} `
    const caret = el.selectionStart
    onInsert(el.value.slice(0, typing.start) + token + el.value.slice(caret), typing.start + token.length)
    setTyping(null)
  }

  /** Les touches de la liste, quand elle est ouverte. Vrai si la touche lui revenait. */
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
    if (!open) return false
    const moves: Record<string, () => void> = {
      ArrowDown: () => setActive((active + 1) % choices.length),
      ArrowUp: () => setActive((active - 1 + choices.length) % choices.length),
      Enter: () => choose(choices[active]),
      Tab: () => choose(choices[active]),
      Escape: () => setTyping(null),
    }
    const move = moves[event.key]
    if (!move || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return false
    event.preventDefault()
    move()
    return true
  }

  // Ce que le champ annonce : la liste qu'il pilote, et l'option en cours.
  const fieldProps = {
    'aria-autocomplete': 'list' as const,
    'aria-controls': open ? `${id}-liste` : undefined,
    'aria-activedescendant': open ? `${id}-${choices[active]?.id}` : undefined,
    // La frappe, et les déplacements du curseur (flèches, clic) : la liste suit l'un et l'autre.
    onInput: track,
    onSelect: track,
    onBlur: () => setTyping(null),
  }

  const list = (
    <>
      <p className="visually-hidden" aria-live="polite">
        {open ? `${choices.length} personnages à citer : les flèches pour choisir, Entrée pour citer.` : ''}
      </p>
      {open && (
        <ul
          id={`${id}-liste`}
          role="listbox"
          aria-label="Personnages à citer"
          className={styles.list}
          style={{ top: typing?.top, left: typing?.left }}
        >
          {choices.map((c, i) => (
            <li
              key={c.id}
              id={`${id}-${c.id}`}
              role="option"
              aria-selected={i === active}
              className={styles.option}
              // Garder le curseur dans le texte : le clic ne lui vole pas la main.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(c)}
            >
              <Seal character={c} />
              <span className={styles.name}>{c.name}</span>
              {c.class && <span className={styles.facts}>{CLASS_LABELS[c.class]}</span>}
            </li>
          ))}
        </ul>
      )}
    </>
  )

  return { fieldProps, onKeyDown, list }
}
