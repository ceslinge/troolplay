import type { ReactNode } from 'react'
import { useScrollToHash } from '../lib/useScrollToHash'
import Sheet from './Sheet'
import styles from './AccountSection.module.css'

type Props = {
  title: string
  /** La graine du papier : chaque feuille a son grain. */
  seed: string
  /** Pour un lien direct, comme celui des mails (#decisions, #demandes). */
  id?: string
  /** Contenu arrivé : on peut descendre jusqu'ici si l'adresse le demande. */
  ready?: boolean
  /** À côté du titre, sur l'étiquette : « Écrire une histoire », « Changer l'ordre ». */
  actions?: ReactNode
  /** Le contenu pose ses propres feuilles (des cartes, un avis) : pas de feuille autour. */
  bare?: boolean
  children: ReactNode
}

/** Une rubrique de Mon espace : son titre sur une étiquette, puis une feuille. */
function AccountSection({ title, seed, id, ready = true, actions, bare = false, children }: Props) {
  // Le lien d'un mail mène ici : on y descend une fois le contenu arrivé.
  useScrollToHash(id, ready)

  return (
    <section className={styles.section} id={id}>
      <div className={`paper-tag ${styles.head} ${actions ? styles.withActions : ''}`}>
        <h2 className={styles.title}>{title}</h2>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {bare ? (
        children
      ) : (
        <Sheet seed={seed} contentClassName={styles.card}>
          {children}
        </Sheet>
      )}
    </section>
  )
}

export default AccountSection
