import { Link, useLocation } from 'react-router'
import { useMe } from '../lib/useMe'
import buttons from './Button.module.css'
import Sheet from './Sheet'
import styles from './MembersOnly.module.css'

/** Les histoires se lisent connecté (décision 25) : on invite, sans rien montrer. */
function MembersOnly() {
  const { pathname, search } = useLocation()
  const me = useMe()
  const next = encodeURIComponent(pathname + search)
  // Déjà inscrit, mais l'adresse attend (#200) : le bandeau du haut dit quoi faire.
  if (me.data) {
    return (
      <Sheet seed="reserve-aux-membres" variant="muted" as="section" contentClassName={styles.card}>
        <p className={styles.text}>Les histoires s'ouvrent dès que ton adresse est confirmée : le lien est dans ta boîte mail.</p>
      </Sheet>
    )
  }
  return (
    <Sheet seed="reserve-aux-membres" variant="muted" as="section" contentClassName={styles.card}>
      <p className={styles.text}>
        Les histoires sont réservées aux membres du panneau. Connecte-toi pour les lire, ou crée ton compte : c'est
        gratuit.
      </p>
      <div className={styles.actions}>
        <Link to={`/connexion?suite=${next}`} className={`${buttons.button} ${buttons.primary}`}>
          Se connecter
        </Link>
        <Link to="/inscription" className={`${buttons.button} ${buttons.secondary}`}>
          Créer un compte
        </Link>
      </div>
    </Sheet>
  )
}

export default MembersOnly
