import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { fetchPlayer } from '../api/players'
import CharacterCard from '../components/CharacterCard'
import PageTitle from '../components/PageTitle'
import ReportButton from '../components/ReportButton'
import { FollowPlayerButton } from '../components/FollowControl'
import StatusPage from '../components/StatusPage'
import Unreachable from '../components/Unreachable'
import buttons from '../components/Button.module.css'
import { useMe } from '../lib/useMe'
import { plural } from '../lib/text'
import styles from './PlayerPage.module.css'

/** La page d'un joueur qui a choisi de montrer ses personnages ensemble (#201). */
function PlayerPage() {
  const { pseudo = '' } = useParams()
  const me = useMe()
  const player = useQuery({ queryKey: ['player', pseudo], queryFn: () => fetchPlayer(pseudo), retry: false })

  if (player.isPending) return null
  if (player.isError) {
    if (!(player.error instanceof ApiError && player.error.status === 404)) return <Unreachable />
    return (
      <StatusPage
        tab="Joueur introuvable"
        icon="compass"
        title="Personne ne joue sous ce nom ici"
        lead="Ce joueur ne montre pas ses personnages ensemble, ou plus. Ses fiches restent sur le panneau, chacune de son côté."
      >
        <Link to="/communaute" className={`${buttons.button} ${buttons.primary}`}>
          Voir la communauté
        </Link>
      </StatusPage>
    )
  }

  const { characters } = player.data
  return (
    <main className={styles.page}>
      <PageTitle>{`Les personnages de ${player.data.pseudo}`}</PageTitle>
      <div className={styles.head}>
        <h1 className="paper-tag page-heading">Les personnages de {player.data.pseudo}</h1>
        <FollowPlayerButton pseudo={player.data.pseudo} followed={player.data.followed} mine={me.data?.pseudo === player.data.pseudo} onWood />
      </div>
      <p className="tally">{characters.length ? plural(characters.length, 'personnage') : 'Aucun personnage à montrer pour l’instant.'}</p>
      {/* Les cartes portent un titre de niveau 3 : la liste a le sien, pour qui navigue de titre en titre. */}
      <h2 className="visually-hidden">Ses personnages</h2>
      <div className={styles.grid}>
        {characters.map((character) => (
          <CharacterCard key={character.id} character={character} showServer />
        ))}
      </div>
      {/* Un pseudo déplacé se signale (#201) : l'équipe peut le retirer. */}
      <div className={`paper-tag ${styles.report}`}>
        <ReportButton target="player" pseudo={player.data.pseudo} mine={me.data?.pseudo === player.data.pseudo} />
      </div>
    </main>
  )
}

export default PlayerPage
