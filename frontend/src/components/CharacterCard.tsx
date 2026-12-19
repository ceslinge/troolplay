import { Link } from 'react-router'
import type { CharacterSummary } from '../api/characters'
import { CLASS_LABELS } from '../lib/classes'
import { formatSchedule } from '../lib/schedule'
import styles from './CharacterCard.module.css'
import Seal from './Seal'
import Sheet from './Sheet'
import { quoted } from '../lib/text'
import { useMarks } from '../lib/useFollow'
import Icon from './Icon'
import marks from './Marks.module.css'

type Props = {
  character: CharacterSummary
  /** Punaisée sur un panneau, comme sur l'accueil. */
  pinned?: boolean
  /** Un aperçu, pendant qu'on écrit sa fiche : rien à ouvrir encore. */
  preview?: boolean
  /** Dans une liste de tous les serveurs : on dit lequel. */
  showServer?: boolean
}

/**
 * Un personnage dans une liste : de quoi donner envie d'ouvrir sa fiche. Une carte de travers sur le
 * panneau, son sceau pressé à cheval sur le coin ; une sur trois tient par un bout de ruban adhésif.
 */
function CharacterCard({ character: c, pinned = false, preview = false, showServer = false }: Props) {
  const facts = [showServer && c.server?.name, c.class && CLASS_LABELS[c.class], c.level && `cercle ${c.level}`].filter(Boolean)
  const schedule = formatSchedule(c.play_days, c.play_periods)
  const fastener = pinned ? 'pin' : c.id % 3 === 1 ? 'tape' : undefined
  const followed = useMarks().characters.has(c.id) && !preview

  const card = (
    <Sheet
      as="article"
      seed={`${c.id}-carte`}
      swing={1.2}
      fastener={fastener}
      corner={<Seal character={c} size="lg" />}
      contentClassName={styles.card}
    >
      {/* Ceux que je suis (#136) : un ruban à côté du sceau, comme les histoires que je garde (#229). */}
      {followed && (
        <span className={marks.ribbons}>
          <span className={marks.ribbon}>
            <Icon name="check" size={14} />
            <span className="visually-hidden">Suivi</span>
          </span>
        </span>
      )}
      <div className={styles.identity}>
        <h3 className={`${styles.name} ${followed ? marks.clearRibbon : ''}`}>{c.name}</h3>
        {c.title && <span className={styles.title}>{c.title}</span>}
        {/* Chaque information d'un tenant : la ligne ne se coupe qu'entre deux. */}
        {facts.length > 0 && (
          <span className={styles.facts}>
            {facts.map((fact) => (
              <span key={String(fact)}>{fact}</span>
            ))}
          </span>
        )}
      </div>
      {c.hook && <p className={styles.hook}>{quoted(c.hook)}</p>}
      {schedule && <p className={styles.schedule}>{schedule}</p>}
      {c.inactive && (
        <div className={styles.tags}>
          <span className={styles.inactive}>En retrait</span>
        </div>
      )}
    </Sheet>
  )

  if (preview) return card
  return (
    <Link to={`/personnages/${c.id}`} className={styles.link}>
      {card}
    </Link>
  )
}

export default CharacterCard
