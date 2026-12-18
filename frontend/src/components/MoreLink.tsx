import type { ReactNode } from 'react'
import { Link } from 'react-router'
import Icon from './Icon'
import styles from './MoreLink.module.css'

/** Vers la suite d'une bande : une étiquette de papier et une flèche, soulignée au survol. */
function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={styles.more}>
      {children}
      <Icon name="arrow" size={16} />
    </Link>
  )
}

export default MoreLink
