import { useQuery } from '@tanstack/react-query'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { fetchPlayer, playerPath } from '../api/players'
import styles from './SamePlayer.module.css'

/**
 * « Du même joueur » (#201), sur une fiche dont le joueur montre ses personnages ensemble :
 * son pseudo, vers sa page, et ses autres personnages.
 */
function SamePlayer({ pseudo, characterId }: { pseudo: string; characterId: number }) {
  const player = useQuery({ queryKey: ['player', pseudo], queryFn: () => fetchPlayer(pseudo), retry: false })
  const others = (player.data?.characters ?? []).filter((c) => c.id !== characterId)

  return (
    <p className={styles.line}>
      Joué par <Link to={playerPath(pseudo)}>{player.data?.pseudo ?? pseudo}</Link>
      {others.length > 0 && (
        <>
          {', du même joueur : '}
          {others.map((c, i) => (
            <Fragment key={c.id}>
              {i > 0 && ', '}
              <Link to={`/personnages/${c.id}`}>{c.name}</Link>
            </Fragment>
          ))}
        </>
      )}
    </p>
  )
}

export default SamePlayer
