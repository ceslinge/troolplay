import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { fetchPlayer } from '../api/players'
import CharacterCard from '../components/CharacterCard'
import PageTitle from '../components/PageTitle'
import MoreMenu from '../components/MoreMenu'
import ReportForm from '../components/ReportForm'
import { FollowPlayerButton } from '../components/FollowControl'
import { IgnorePlayerButton, IgnorePlayerForm } from '../components/IgnoreControl'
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
  const [panel, setPanel] = useState<'report' | 'ignore' | null>(null)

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
  const mine = me.data?.pseudo === player.data.pseudo
  return (
    <main className={styles.page}>
      <PageTitle>{`Les personnages de ${player.data.pseudo}`}</PageTitle>
      <div className={styles.head}>
        <h1 className="paper-tag page-heading">Les personnages de {player.data.pseudo}</h1>
        {/* Ignoré, on ne propose pas de le suivre : « Ignoré » permet d'y revenir (#241). */}
        {!player.data.ignored && (
          <FollowPlayerButton pseudo={player.data.pseudo} followed={player.data.followed} mine={mine} onWood />
        )}
        <IgnorePlayerButton
          pseudo={player.data.pseudo}
          ignored={player.data.ignored}
          mine={mine}
          onAsk={() => setPanel('ignore')}
        />
        <MoreMenu
          label={`Plus d'actions sur ${player.data.pseudo}`}
          onWood
          items={[me.data && !mine && { label: 'Signaler ce pseudo', onSelect: () => setPanel('report') }]}
        />
      </div>
      {/* Un pseudo déplacé se signale (#201) : l'équipe peut le retirer. */}
      {panel === 'report' && <ReportForm target="player" pseudo={player.data.pseudo} onClose={() => setPanel(null)} />}
      {panel === 'ignore' && <IgnorePlayerForm pseudo={player.data.pseudo} onClose={() => setPanel(null)} />}
      {player.data.ignored && (
        <p className={`paper-tag ${styles.note}`}>
          Tu ignores {player.data.pseudo} : ses personnages n'apparaissent plus dans tes listes. Un clic sur « Ignoré » annule.
        </p>
      )}
      <p className="tally">{characters.length ? plural(characters.length, 'personnage') : 'Aucun personnage à montrer pour l’instant.'}</p>
      {/* Les cartes portent un titre de niveau 3 : la liste a le sien, pour qui navigue de titre en titre. */}
      <h2 className="visually-hidden">Ses personnages</h2>
      <div className={styles.grid}>
        {characters.map((character) => (
          <CharacterCard key={character.id} character={character} showServer />
        ))}
      </div>
    </main>
  )
}

export default PlayerPage
