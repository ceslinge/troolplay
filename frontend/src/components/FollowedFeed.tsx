import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { fetchFeed } from '../api/follows'
import { HOME_SEEN_KEY, readStored, store } from '../lib/storage'
import MoreLink from './MoreLink'
import Seal from './Seal'
import Sheet from './Sheet'
import StoryCard from './StoryCard'
import styles from './FollowedFeed.module.css'

/** La visite précédente, lue une fois ; celle-ci devient la précédente de la prochaine. */
function usePreviousVisit(): number | undefined {
  const [previous] = useState(() => Number(readStored(HOME_SEEN_KEY)) || undefined)
  useEffect(() => store(HOME_SEEN_KEY, String(Date.now())), [])
  return previous
}

/**
 * En tête de l'accueil (#136) : ceux que je suis, du plus récemment actif au moins, et leurs
 * dernières histoires. Ce qui est paru depuis ma dernière visite porte « Nouveau ». Rien tant
 * que je ne suis personne : l'accueil reste celui de tout le monde.
 */
function FollowedFeed() {
  const feed = useQuery({ queryKey: ['feed'], queryFn: fetchFeed })
  const previous = usePreviousVisit()
  if (!feed.data?.characters.length) return null
  const { characters, stories } = feed.data

  return (
    <section className={styles.feed} aria-labelledby="suivis">
      <div className={styles.head}>
        <h2 id="suivis" className="band">
          Ceux que tu suis
        </h2>
        <MoreLink to="/communaute/tous?suivis=oui">Les retrouver dans la communauté</MoreLink>
      </div>
      <Sheet seed="accueil-suivis" swing={0.4} className={styles.band} contentClassName={styles.strip}>
        <ul className={styles.people}>
          {characters.map((c) => (
            <li key={c.id}>
              <Link to={`/personnages/${c.id}`} className={styles.person}>
                <Seal character={c} size="md" />
                <span className={styles.name}>{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
      {stories.length > 0 ? (
        <div className={styles.stories}>
          {stories.map((story) => (
            <StoryCard
              key={story.id}
              story={story}
              showServer
              fresh={previous !== undefined && Date.parse(story.published_at ?? '') > previous}
            />
          ))}
        </div>
      ) : (
        <p className={`paper-tag ${styles.quiet}`}>Pas encore d'histoire de leur part. Elles arriveront ici.</p>
      )}
    </section>
  )
}

export default FollowedFeed
