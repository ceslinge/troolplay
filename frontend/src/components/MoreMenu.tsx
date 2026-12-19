import { type KeyboardEvent, useCallback, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePopover } from '../lib/usePopover'
import styles from './MoreMenu.module.css'

export type MoreItem = {
  label: string
  onSelect: () => void
  /** Pour un lecteur d'écran, quand plusieurs menus se ressemblent : « vers Maëlis ». */
  detail?: string
}

type Props = {
  /** Ce que le bouton annonce : « Plus d'actions sur Gorrik ». */
  label: string
  items: (MoreItem | false | null | undefined)[]
  /** Posé sur le bois plutôt que sur une feuille. */
  onWood?: boolean
}

/**
 * Les gestes rares (#229) derrière « ⋯ » : signaler, ignorer, retirer un lien, corriger… Ils restent
 * à un clic, sans charger la page. Le modèle « bouton de menu » des recommandations ARIA : les
 * flèches parcourent, Entrée choisit, Échap referme et rend le focus au bouton. Rien à proposer,
 * pas de bouton.
 */
function MoreMenu({ label, items, onWood = false }: Props) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const place = usePopover(open, close, button, menu, 'end')
  const shown = items.filter((item): item is MoreItem => Boolean(item))
  if (shown.length === 0) return null

  function focusItem(index: number) {
    const buttons = menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
    if (!buttons?.length) return
    buttons[(index + buttons.length) % buttons.length].focus()
  }

  function choose(item: MoreItem) {
    setOpen(false)
    button.current?.focus()
    item.onSelect()
  }

  function onMenuKey(event: KeyboardEvent) {
    const buttons = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const keys: Record<string, () => void> = {
      ArrowDown: () => focusItem(at + 1),
      ArrowUp: () => focusItem(at - 1),
      Home: () => focusItem(0),
      End: () => focusItem(-1),
      Escape: () => {
        setOpen(false)
        button.current?.focus()
      },
      Tab: () => setOpen(false),
    }
    const action = keys[event.key]
    if (!action) return
    if (event.key !== 'Tab') event.preventDefault()
    action()
  }

  function toggle(first: number | null) {
    if (open) return setOpen(false)
    setOpen(true)
    if (first !== null) requestAnimationFrame(() => focusItem(first))
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className={`${styles.button} ${onWood ? styles.onWood : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        aria-label={label}
        title={label}
        onClick={(event) => toggle(event.detail === 0 ? 0 : null)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            toggle(event.key === 'ArrowDown' ? 0 : -1)
          }
        }}
      >
        <span aria-hidden="true">⋯</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            id={`${id}-menu`}
            role="menu"
            aria-label={label}
            className={`paper-tag ${styles.menu}`}
            style={place ? { top: place.top, left: place.left } : { visibility: 'hidden' }}
            data-above={place?.above || undefined}
            onKeyDown={onMenuKey}
          >
            {shown.map((item) => (
              <button key={item.label} type="button" role="menuitem" tabIndex={-1} onClick={() => choose(item)}>
                {item.label}
                {item.detail && <span className="visually-hidden"> {item.detail}</span>}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}

export default MoreMenu
