import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { StorySummary } from '../api/stories'
import { useFresh } from '../lib/fresh'
import { readingLabel, storyDate, WARNING_LABELS } from '../lib/stories'
import { plural } from '../lib/text'
import { useMarks } from '../lib/useFollow'
import Icon from './Icon'
import marks from './Marks.module.css'
import Seal from './Seal'
import Sheet from './Sheet'
import StoryLink from './StoryLink'
import styles from './StoryCard.module.css'

type Props = {
  story: StorySummary
  /** Sur la fiche d'un personnage, inutile de répéter qui signe. */
  showCharacter?: boolean
  /** Dans une liste de tous les serveurs : on dit lequel. */
  showServer?: boolean
  /** En bas de la carte : ce qu'on peut y faire, comme retirer le lien vers son personnage. */
  footer?: ReactNode
  /** Sous l'histoire d'origine, inutile de redire à quoi elle répond (#107). */
  showReplyTo?: boolean
}

/**
 * Une histoire dans une liste : de quoi choisir avant de l'ouvrir. De travers sur le panneau, scellée
 * du sceau de qui la signe. Ce que moi seul vois s'accroche au bord (#229) : « nouveau » sur un bout
 * de ruban adhésif, un signet si je la garde.
 */
function StoryCard({ story, showCharacter = true, showServer = false, footer, showReplyTo = true }: Props) {
  const warned = story.content_warnings.length > 0
  const kept = useMarks().stories.has(story.id)
  const fresh = useFresh()(story)
  const replyTo = showReplyTo ? story.reply_to : null
  return (
    <Sheet
      as="article"
      seed={`histoire-${story.id}-carte`}
      swing={0.8}
      corner={story.character && <Seal character={story.character} size="lg" />}
      contentClassName={styles.card}
    >
      {fresh && (
        <span className={marks.tape}>
          nouveau<span className="visually-hidden"> depuis ta dernière visite</span>
        </span>
      )}
      {kept && (
        <span className={marks.ribbons}>
          <span className={marks.ribbon}>
            <Icon name="bookmark" size={14} />
            <span className="visually-hidden">Gardée</span>
          </span>
        </span>
      )}
      <h3 className={`${styles.title} ${kept ? marks.besideRibbon : ''}`}>
        <StoryLink id={story.id}>{story.title}</StoryLink>
      </h3>
      <p className={styles.meta}>
        {showCharacter && story.character && (
          <span>
            <Link to={`/personnages/${story.character.id}`} className={styles.character}>
              {story.character.name}
            </Link>
            {showServer && story.character.server && ` sur ${story.character.server.name}`}
          </span>
        )}
        {story.published_at && <span>{storyDate(story.published_at)}</span>}
        <span>{readingLabel(story.reading_minutes)}</span>
      </p>
      {/* Répondre par une histoire (#107) : un fil discret vers celle à laquelle elle répond. */}
      {replyTo && (
        <p className={styles.replyTo}>
          <Icon name="reply" size={14} />
          <span>
            en réponse à <cite>{replyTo.title}</cite>
          </span>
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
      {(story.replies > 0 || footer) && (
        <div className={styles.footer}>
          {story.replies > 0 && (
            <span className={styles.replies}>
              <Icon name="bubbles" size={14} /> {plural(story.replies, 'réponse')}
            </span>
          )}
          {footer}
        </div>
      )}
    </Sheet>
  )
}

export default StoryCard
