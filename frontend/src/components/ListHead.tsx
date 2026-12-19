import type { ReactNode } from 'react'
import type { IconName } from './Icon'
import Medallion from './Medallion'
import styles from './ListHead.module.css'

export type Heading = {
  id: string
  title: ReactNode
  /** Sur une fiche, un médaillon devant, comme ses sections ; dans la communauté, une bande de bois. */
  icon?: IconName
  level?: 2 | 3
  /** À droite : le tri, un filtre, « Écrire une histoire »… */
  extra?: ReactNode
}

type Props = Heading & {
  /** Combien la liste en compte. Rien tant qu'elle charge, ni quand elle est vide. */
  count?: number
  /** Pour un lecteur d'écran : « 3 histoires », pas « 3 ». Sans nombre, inutile. */
  noun?: (count: number) => string
}

/**
 * Le titre d'une liste (#229) : son nom et son nombre sur une seule étiquette, ce qui va avec à
 * droite. Il remplace le titre, la bande du nombre et le tri qui s'empilaient.
 */
function ListHead({ id, title, icon, level = 2, extra, count, noun }: Props) {
  const Tag = level === 2 ? 'h2' : 'h3'
  return (
    <div className={icon ? `paper-tag ${styles.paper}` : styles.band}>
      {icon && <Medallion icon={icon} />}
      <Tag id={id} className={icon ? styles.title : `band ${styles.title}`}>
        {title}
      </Tag>
      <span className={styles.count} aria-live="polite">
        {count ? (
          <>
            <span aria-hidden="true">{count}</span>
            <span className="visually-hidden">{noun ? noun(count) : ''}</span>
          </>
        ) : null}
      </span>
      {extra && <div className={styles.extra}>{extra}</div>}
    </div>
  )
}

export default ListHead
