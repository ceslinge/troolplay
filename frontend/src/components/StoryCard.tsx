import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { StorySummary } from '../api/stories'
import { readingLabel, storyDate, WARNING_LABELS } from '../lib/stories'
import Seal from './Seal'
import Sheet from './Sheet'
import styles from './StoryCard.module.css'
import { useMarks } from '../lib/useFollow'
import Icon from './Icon'
import { plural, quoted } from '../lib/text'

type Props = {
  story: StorySummary
  /** Sur la fiche d'un personnage, inutile de répéter qui signe. */
  showCharacter?: boolean
  /** Dans une liste de tous les serveurs : on dit lequel. */
  showServer?: boolean
  /** En bas de la carte : ce qu'on peut y faire, comme retirer le lien vers son personnage. */
  footer?: ReactNode
  /** Parue depuis ma dernière visite (#136). */
  fresh?: boolean
  /** Sous l'histoire d'origine, inutile de redire à quoi elle répond (#107). */
  showReplyTo?: boolean
}

/** Une histoire dans une liste : de quoi choisir avant de l'ouvrir. De travers sur le panneau, scellée du sceau de qui la signe. */
function StoryCard({ story, showCharacter = true, showServer = false, footer, fresh = false, showReplyTo = true }: Props) {
  const warned = story.content_warnings.length > 0
  // Une histoire que je garde (#136) : un marque-page, que moi seul vois.
  const kept = useMarks().stories.has(story.id)
  const replyTo = showReplyTo ? story.reply_to : null
  return (
    <Sheet
      as="article"
      seed={`histoire-${story.id}-carte`}
      swing={0.8}
      corner={story.character && <Seal character={story.character} size="lg" />}
      contentClassName={styles.card}
    >
      <h3 className={styles.title}>
        <Link to={`/histoires/${story.id}`}>{story.title}</Link>
        {fresh && <span className={styles.fresh}>Nouveau</span>}
      </h3>
      <p className={styles.meta}>
        {showCharacter && story.character && (
          <>
            <Link to={`/personnages/${story.character.id}`} className={styles.character}>
              {story.character.name}
            </Link>
            {showServer && story.character.server && ` sur ${story.character.server.name}`}
            {' · '}
          </>
        )}
        {story.published_at && storyDate(story.published_at)} · {readingLabel(story.reading_minutes)}
      </p>
      {/* Répondre par une histoire (#107) : à quoi elle répond, et combien lui répondent, s'il y en a. */}
      {(kept || replyTo || story.replies > 0) && (
        <p className={styles.marks}>
          {replyTo && (
            <span className={styles.replyTo}>
              <Icon name="reply" size={14} /> Réponse à {quoted(replyTo.title)}
            </span>
          )}
          {story.replies > 0 && (
            <span className={styles.replyTo}>
              <Icon name="bubbles" size={14} /> {plural(story.replies, 'réponse')}
            </span>
          )}
          {kept && (
            <span className={styles.kept}>
              <Icon name="bookmark" size={14} /> Gardée
            </span>
          )}
        </p>
      )}
      {warned ? (
        <p className={styles.warning}>
          <strong>Avertissement :</strong> {story.content_warnings.map((w) => WARNING_LABELS[w]).join(', ')}
          {story.content_note && <> · {story.content_note}</>}
        </p>
      ) : (
        story.excerpt && <p className={styles.excerpt}>{story.excerpt}</p>
      )}
      {footer && <div className={styles.footer}>{footer}</div>}
    </Sheet>
  )
}

export default StoryCard
