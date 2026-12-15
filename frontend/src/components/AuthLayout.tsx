import type { ReactNode } from 'react'
import type { IconName } from './Icon'
import Medallion from './Medallion'
import PageTitle from './PageTitle'
import Sheet from './Sheet'
import styles from './AuthLayout.module.css'

/** Un mot d'accueil, posé sur le bois à côté du formulaire. */
export type Welcome = {
  kicker: string
  line: string
  points?: { icon: IconName; text: string }[]
}

type Props = {
  title: string
  seed: string
  welcome?: Welcome
  children: ReactNode
}

/**
 * Le gabarit des pages de compte (connexion, inscription, mot de passe, vérification) : la feuille du
 * formulaire, punaisée ; et, quand on l'invite, un mot d'accueil sur le bois. Le formulaire vient
 * d'abord, à l'écran comme pour les lecteurs d'écran ; sur un grand écran, l'accueil passe à sa gauche.
 */
function AuthLayout({ title, seed, welcome, children }: Props) {
  return (
    <main className={`${styles.page} ${welcome ? styles.welcoming : ''}`}>
      <PageTitle>{title}</PageTitle>
      <Sheet seed={seed} as="section" fastener="pin" swing={0.6} className={styles.sheet}>
        {children}
      </Sheet>
      {welcome && (
        <div className={`plaque ${styles.welcome}`}>
          <p className={styles.kicker}>{welcome.kicker}</p>
          <p className={styles.line}>{welcome.line}</p>
          {welcome.points && (
            <ul className={styles.points}>
              {welcome.points.map((point) => (
                <li key={point.text}>
                  <Medallion icon={point.icon} />
                  {point.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </main>
  )
}

export default AuthLayout
