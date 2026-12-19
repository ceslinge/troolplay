import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { fetchFeed } from '../api/follows'
import MoreLink from './MoreLink'
import Seal from './Seal'
import Sheet from './Sheet'
import StoryCard from './StoryCard'
import styles from './FollowedFeed.module.css'

/**
 * En tête de l'accueil (#136) : ceux que je suis, du plus récemment actif au moins, et leurs
 * dernières histoires. Ce qui est paru depuis ma dernière visite porte le ruban « nouveau » (#229). Rien tant
 * que je ne suis personne : l'accueil reste celui de tout le monde.
 */
function FollowedFeed() {
  const feed = useQuery({ queryKey: ['feed'], queryFn: fetchFeed })
  if (!feed.data) return null
  const { characters, stories } = feed.data
  // Personne encore : l'accueil d'un membre dit comment le remplir (#229).
  if (!characters.length) {
    return (
      <section className={styles.feed} aria-labelledby="suivis">
        <div className={styles.head}>
          <h2 id="suivis" className="band">
            Ceux que tu suis
          </h2>
          <MoreLink to="/communaute">Parcourir la communauté</MoreLink>
        </div>
        <p className={`paper-tag ${styles.quiet}`}>
          Personne pour l'instant. Suis des personnages depuis leur fiche pour retrouver ici leurs histoires.
        </p>
      </section>
    )
  }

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
