import type { CSSProperties, ReactNode } from 'react'
import { hashString } from '../lib/hash'
import styles from './Sheet.module.css'

type Props = {
  children: ReactNode
  variant?: 'plain' | 'marked' | 'muted' | 'note'
  /** Ce qui la tient au panneau : une punaise en haut, ou un bout de ruban adhésif sur le coin. */
  fastener?: 'pin' | 'tape'
  as?: 'div' | 'section' | 'article' | 'aside'
  /** Placement de la feuille dans la page (largeur, flex…). */
  className?: string
  /** Mise en page de son contenu. */
  contentClassName?: string
  /** Donne à la feuille une légère inclinaison, toujours la même pour un même texte. */
  seed?: string
  /** L'inclinaison au plus, en degrés : une petite carte peut pencher plus qu'une grande feuille. */
  swing?: number
  /** Posé à cheval sur le coin haut droit, comme un sceau sur une lettre ; la feuille garde la place au-dessus. */
  corner?: ReactNode
  /** De 0 (neuve) à 1 (vieille) : jaunit les bords du papier. */
  age?: number
}

/** Entre -swing et +swing degrés, toujours le même pour un même texte. Par défaut 0,4 :
    assez pour le vivant, pas assez pour gêner la lecture d'une grande feuille. */
function tiltFor(seed: string, swing: number): string {
  return `${(((hashString(seed) % 81) - 40) / 40) * swing}deg`
}

/** Une feuille de papier posée sur le panneau : le support porte l'ombre, le papier son grain. */
function Sheet({
  children,
  variant = 'plain',
  fastener,
  as: Tag = 'div',
  className = '',
  contentClassName = '',
  seed,
  swing = 0.4,
  corner,
  age = 0,
}: Props) {
  const style = {
    '--tilt': seed ? tiltFor(seed, swing) : '0deg',
    '--age': Math.min(Math.max(age, 0), 1),
  } as CSSProperties

  return (
    <Tag className={`${styles.sheet} ${corner ? styles.cornered : ''} ${className}`} style={style}>
      {fastener && <span className={styles[fastener]} aria-hidden="true" />}
      {corner && <span className={styles.corner}>{corner}</span>}
      <div className={`${styles.paper} ${styles[variant]} ${contentClassName}`}>
        {children}
      </div>
    </Tag>
  )
}

export default Sheet
