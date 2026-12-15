import type { ReactNode } from 'react'
import type { Server } from '../api/servers'
import CharacterCard from '../components/CharacterCard'
import { type Draft, summaryOfDraft } from './characterForm'
import styles from './CreateCharacterPage.module.css'

/**
 * La fiche à gauche ; à droite, sa carte telle que les autres la verront sur le panneau, à mesure
 * qu'on écrit. Sur téléphone, la fiche prend toute la place.
 */
function WithPreview({ draft, server, id, children }: { draft: Draft; server: Server | undefined; id?: number; children: ReactNode }) {
  return (
    <div className={styles.layout}>
      <div className={styles.form}>{children}</div>
      <aside className={styles.preview} aria-labelledby="apercu-titre">
        <h2 id="apercu-titre" className={styles.previewTitle}>
          Sur le panneau
        </h2>
        {draft.name.trim() ? (
          <CharacterCard character={summaryOfDraft(draft, server, id)} preview pinned />
        ) : (
          <p className={styles.previewEmpty}>Donne-lui un nom : sa carte apparaît ici.</p>
        )}
      </aside>
    </div>
  )
}

export default WithPreview
