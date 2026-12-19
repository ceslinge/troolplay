import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { fetchStories } from '../api/stories'
import { useActiveCharacter, useMyCharacters } from '../lib/activeCharacter'
import { useFresh } from '../lib/fresh'
import { plural } from '../lib/text'
import buttons from './Button.module.css'
import Icon from './Icon'
import styles from './Welcome.module.css'

// Une page d'histoires de ceux qu'on suit : de quoi compter les nouvelles, sans les compter toutes.
const LOOKED_AT = 20

/** Bonjour le jour, bonsoir le soir et la nuit. */
function greeting(hour: number): string {
  return hour >= 5 && hour < 18 ? 'Bonjour' : 'Bonsoir'
}

/**
 * L'accueil d'un membre (#229), à la place de la vitrine des visiteurs : son nom, ce qui est
 * nouveau chez ceux qu'il suit, et ses deux gestes du jour. Sans personnage encore, le premier.
 */
function Welcome() {
  const mine = useMyCharacters()
  const active = useActiveCharacter()
  const followed = useQuery({
    queryKey: ['stories', { followed: true }],
    queryFn: () => fetchStories({ followed: true }, LOOKED_AT),
  })
  const fresh = useFresh()
  if (mine === undefined) return null

  const count = followed.data?.items.filter(fresh).length ?? 0
  const news =
    count === 0
      ? null
      : `${count >= LOOKED_AT ? 'Au moins ' : ''}${plural(count, 'histoire nouvelle', 'histoires nouvelles')} chez ceux que tu suis.`

  return (
    <section className={`paper-tag ${styles.welcome}`} aria-labelledby="bienvenue">
      <div className={styles.text}>
        <h1 id="bienvenue" className={styles.hello}>
          {greeting(new Date().getHours())}
          {active ? <>, {active.name}.</> : '.'}
        </h1>
        {news && <p className={styles.news}>{news}</p>}
      </div>
      <div className={styles.actions}>
        {active ? (
          <>
            <Link to="/histoires/nouvelle" className={`${buttons.button} ${buttons.primary} ${styles.action}`}>
              <Icon name="quill" size={18} /> Écrire une histoire
            </Link>
            {/* « Pour écrire » : arriver sur la section par un onglet ne doit pas ouvrir le clavier. */}
            <Link
              to={`/personnages/${active.id}#traces`}
              state={{ write: true }}
              className={`${buttons.button} ${buttons.secondary} ${styles.action}`}
            >
              <Icon name="pin" size={18} /> Noter une trace
            </Link>
          </>
        ) : (
          <Link to="/personnages/nouveau" className={`${buttons.button} ${buttons.primary}`}>
            Présenter mon premier personnage
          </Link>
        )}
      </div>
    </section>
  )
}

export default Welcome
