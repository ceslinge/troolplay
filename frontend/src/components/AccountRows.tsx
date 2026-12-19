import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useFromHere } from '../lib/place'
import type { CharacterSummary } from '../api/characters'
import styles from './AccountRows.module.css'
import Seal from './Seal'

type RowProps = {
  /** Devant le nom : un sceau, une icône. */
  lead: ReactNode
  to: string
  name: string
  /** Après le nom, en plus discret : le serveur, qui signe. */
  detail?: ReactNode
  action: string
  busy: boolean
  onAction: () => void
}

/** Une ligne d'une liste de « Mon espace » : ce qu'on a mis de côté, et de quoi le reprendre. */
export function AccountRow({ lead, to, name, detail, action, busy, onAction }: RowProps) {
  // Une histoire gardée s'ouvre avec « ← Retour à ton espace » (#229).
  const from = useFromHere()
  return (
    <li className={styles.row}>
      <Link to={to} state={from} className={styles.who}>
        {lead}
        <span className={styles.name}>{name}</span>
        {detail && <span className={styles.detail}>{detail}</span>}
      </Link>
      {/* Un geste discret au bout de la ligne (#229), plutôt qu'un gros bouton par ligne. */}
      <button type="button" className={`action-link ${styles.action}`} disabled={busy} aria-busy={busy || undefined} onClick={onAction}>
        {action}
      </button>
    </li>
  )
}

/** Un personnage dans ces listes : son sceau, son nom, son serveur. */
export function CharacterRow({
  character,
  ...action
}: { character: CharacterSummary } & Pick<RowProps, 'action' | 'busy' | 'onAction'>) {
  return (
    <AccountRow
      lead={<Seal character={character} />}
      to={`/personnages/${character.id}`}
      name={character.name}
      detail={character.server?.name}
      {...action}
    />
  )
}

export function AccountRows({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>
}
